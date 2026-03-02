/**
 * Device Service
 * 
 * Handles device lifecycle management:
 * - Registration and activation
 * - Status management
 * - Session handling
 * - Firmware updates
 */

import { prisma } from '../lib/prisma';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import {
  generateDeviceToken,
  generateSessionKey,
  verifyDeviceSignature,
  createDeviceSession,
  hexToBytes,
  bytesToHex,
  generateChallenge,
} from './crypto';
import { registerDeviceOnChain, verifyDeviceOnChain } from './blockchain';

// ============================================================================
// INTERFACES
// ============================================================================

export interface DeviceRegistrationInput {
  deviceId: string;
  name: string;
  type: 'SENSOR' | 'ACTUATOR' | 'GATEWAY' | 'CONTROLLER' | 'OTHER';
  publicKey: string;
  attributes?: Record<string, any>;
  capabilities?: string[];
  ownerId?: string;
}

export interface DeviceActivationInput {
  deviceId: string;
  token: string;
  signature: string;
  nonce: string;
}

export interface DeviceAuthInput {
  deviceId: string;
  nonce: string;
  signature: string;
  timestamp: number;
}

export interface DeviceFilterOptions {
  status?: string;
  type?: string;
  ownerId?: string;
  edgeServerId?: string;
  page?: number;
  limit?: number;
}

// ============================================================================
// DEVICE REGISTRATION
// ============================================================================

/**
 * Register a new device
 */
export async function registerDevice(
  input: DeviceRegistrationInput
): Promise<{ device: any; token: string }> {
  const { deviceId, name, type, publicKey, attributes, capabilities, ownerId } = input;

  // Check if device already exists
  const existing = await prisma.device.findUnique({
    where: { deviceId },
  });

  if (existing) {
    throw new AppError('Device already registered', 409);
  }

  // Validate public key format (64 hex chars = 32 bytes)
  if (!/^[a-fA-F0-9]{64}$/.test(publicKey)) {
    throw new AppError('Invalid public key format', 400);
  }

  // Generate device token
  const deviceToken = await generateDeviceToken(deviceId, publicKey);

  // Create device
  const device = await prisma.device.create({
    data: {
      deviceId,
      name,
      type,
      publicKey,
      deviceToken,
      ownerId,
      status: 'REGISTERED',
      attributes: attributes || {},
      capabilities: capabilities || [],
      registeredAt: new Date(),
    },
    select: {
      id: true,
      deviceId: true,
      name: true,
      type: true,
      status: true,
      publicKey: true,
      registeredAt: true,
    },
  });

  // Register on blockchain if enabled
  if (process.env.BLOCKCHAIN_ENABLED === 'true') {
    try {
      const txHash = await registerDeviceOnChain({
        id: device.id,
        deviceId: device.deviceId,
        publicKey: device.publicKey,
        type: device.type,
      });
      
      await prisma.device.update({
        where: { id: device.id },
        data: { blockchainTxId: txHash },
      });
      
      logger.info(`Device ${deviceId} registered on blockchain: ${txHash}`);
    } catch (error) {
      logger.warn(`Blockchain registration failed for ${deviceId}:`, error);
      // Continue without blockchain - can retry later
    }
  }

  logger.info(`Device registered: ${deviceId}`);

  return { device, token: deviceToken };
}

/**
 * Activate a registered device
 */
export async function activateDevice(
  input: DeviceActivationInput
): Promise<{ device: any; sessionId: string }> {
  const { deviceId, token, signature, nonce } = input;

  // Find device
  const device = await prisma.device.findUnique({
    where: { deviceId },
  });

  if (!device) {
    throw new AppError('Device not found', 404);
  }

  if (device.status !== 'REGISTERED') {
    throw new AppError(`Cannot activate device in ${device.status} status`, 400);
  }

  // Verify token
  if (device.deviceToken !== token) {
    throw new AppError('Invalid device token', 401);
  }

  // Verify signature
  const message = new TextEncoder().encode(`${deviceId}:${nonce}`);
  const signatureBytes = hexToBytes(signature);
  
  const isValid = verifyDeviceSignature(message, signatureBytes, device.publicKey);
  
  if (!isValid) {
    logger.warn(`Invalid activation signature for device: ${deviceId}`);
    throw new AppError('Invalid signature', 401);
  }

  // Generate session key
  const sessionKey = generateSessionKey(deviceId);
  
  // Create session
  const { sessionId } = await createDeviceSession(deviceId, sessionKey);

  // Update device status
  await prisma.device.update({
    where: { deviceId },
    data: {
      status: 'ACTIVE',
      deviceToken: null, // Clear token after activation
      lastSeenAt: new Date(),
    },
  });

  logger.info(`Device activated: ${deviceId}`);

  return {
    device: {
      ...device,
      status: 'ACTIVE',
    },
    sessionId,
  };
}

// ============================================================================
// DEVICE AUTHENTICATION
// ============================================================================

/**
 * Generate authentication challenge
 */
export async function generateAuthChallenge(
  deviceId: string
): Promise<{ challenge: string; timestamp: number; expiresIn: number }> {
  const device = await prisma.device.findUnique({
    where: { deviceId },
  });

  if (!device) {
    throw new AppError('Device not found', 404);
  }

  if (device.status !== 'ACTIVE') {
    throw new AppError('Device not active', 403);
  }

  // Verify on blockchain if enabled
  if (process.env.BLOCKCHAIN_ENABLED === 'true') {
    const { verified } = await verifyDeviceOnChain(deviceId, device.publicKey);
    if (!verified) {
      throw new AppError('Device not verified on blockchain', 403);
    }
  }

  const { challenge, timestamp } = generateChallenge();
  
  // Store challenge temporarily (could use Redis in production)
  await prisma.deviceSession.create({
    data: {
      deviceId: device.id,
      sessionId: bytesToHex(challenge.slice(0, 16)),
      nonce1: bytesToHex(challenge),
      phase: 'pending_auth',
      expiresAt: new Date(Date.now() + 60000), // 1 minute
    },
  });

  return {
    challenge: bytesToHex(challenge),
    timestamp,
    expiresIn: 60, // seconds
  };
}

/**
 * Verify authentication response
 */
export async function verifyAuthResponse(
  input: DeviceAuthInput
): Promise<{ authenticated: boolean; sessionId?: string; expiresAt?: Date }> {
  const { deviceId, nonce, signature, timestamp } = input;

  // Check timestamp (within 60 seconds)
  const now = Date.now();
  if (Math.abs(now - timestamp) > 60000) {
    throw new AppError('Authentication expired', 401);
  }

  // Find device
  const device = await prisma.device.findUnique({
    where: { deviceId },
  });

  if (!device) {
    throw new AppError('Device not found', 404);
  }

  // Find pending challenge
  const pendingSession = await prisma.deviceSession.findFirst({
    where: {
      deviceId: device.id,
      phase: 'pending_auth',
      nonce1: nonce,
      expiresAt: { gt: new Date() },
    },
  });

  if (!pendingSession) {
    throw new AppError('Invalid or expired challenge', 401);
  }

  // Verify signature
  const message = new TextEncoder().encode(nonce);
  const signatureBytes = hexToBytes(signature);
  
  const isValid = verifyDeviceSignature(message, signatureBytes, device.publicKey);

  if (!isValid) {
    // Delete failed challenge
    await prisma.deviceSession.delete({
      where: { id: pendingSession.id },
    });
    
    logger.warn(`Authentication failed for device: ${deviceId}`);
    return { authenticated: false };
  }

  // Generate session key
  const sessionKey = generateSessionKey(deviceId);
  
  // Update session
  await prisma.deviceSession.update({
    where: { id: pendingSession.id },
    data: {
      phase: 'established',
      keyCommitment: bytesToHex(sessionKey.commitment),
      expiresAt: sessionKey.expiresAt,
      lastActivityAt: new Date(),
    },
  });

  // Update device last seen
  await prisma.device.update({
    where: { deviceId },
    data: { lastSeenAt: new Date() },
  });

  logger.info(`Device authenticated: ${deviceId}`);

  return {
    authenticated: true,
    sessionId: pendingSession.sessionId,
    expiresAt: sessionKey.expiresAt,
  };
}

// ============================================================================
// DEVICE QUERIES
// ============================================================================

/**
 * Get device by ID
 */
export async function getDeviceById(id: string): Promise<any> {
  const device = await prisma.device.findUnique({
    where: { id },
    include: {
      owner: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      edgeServer: {
        select: {
          id: true,
          name: true,
          status: true,
        },
      },
      sessions: {
        where: {
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      },
    },
  });

  if (!device) {
    throw new AppError('Device not found', 404);
  }

  return device;
}

/**
 * Get device by device ID (external identifier)
 */
export async function getDeviceByDeviceId(deviceId: string): Promise<any> {
  const device = await prisma.device.findUnique({
    where: { deviceId },
    include: {
      owner: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      edgeServer: true,
    },
  });

  if (!device) {
    throw new AppError('Device not found', 404);
  }

  return device;
}

/**
 * List devices with filters
 */
export async function listDevices(
  options: DeviceFilterOptions
): Promise<{ devices: any[]; total: number; page: number; limit: number }> {
  const { status, type, ownerId, edgeServerId, page = 1, limit = 20 } = options;
  const skip = (page - 1) * limit;

  const where: any = {};
  if (status) where.status = status;
  if (type) where.type = type;
  if (ownerId) where.ownerId = ownerId;
  if (edgeServerId) where.edgeServerId = edgeServerId;

  const [devices, total] = await Promise.all([
    prisma.device.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
          },
        },
        edgeServer: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
      },
    }),
    prisma.device.count({ where }),
  ]);

  return { devices, total, page, limit };
}

// ============================================================================
// DEVICE MANAGEMENT
// ============================================================================

/**
 * Update device
 */
export async function updateDevice(
  id: string,
  data: {
    name?: string;
    description?: string;
    attributes?: Record<string, any>;
    capabilities?: string[];
    edgeServerId?: string;
  }
): Promise<any> {
  const device = await prisma.device.findUnique({
    where: { id },
  });

  if (!device) {
    throw new AppError('Device not found', 404);
  }

  const updated = await prisma.device.update({
    where: { id },
    data: {
      ...data,
      updatedAt: new Date(),
    },
  });

  logger.info(`Device updated: ${device.deviceId}`);

  return updated;
}

/**
 * Deactivate device
 */
export async function deactivateDevice(
  id: string,
  reason?: string
): Promise<any> {
  const device = await prisma.device.findUnique({
    where: { id },
  });

  if (!device) {
    throw new AppError('Device not found', 404);
  }

  // Revoke all active sessions
  await prisma.deviceSession.deleteMany({
    where: { deviceId: id },
  });

  // Update status
  const updated = await prisma.device.update({
    where: { id },
    data: {
      status: 'INACTIVE',
      updatedAt: new Date(),
    },
  });

  // Create audit log
  await prisma.auditLog.create({
    data: {
      action: 'DEVICE_DEACTIVATED',
      resourceType: 'DEVICE',
      resourceId: device.deviceId,
      details: { reason },
    },
  });

  logger.info(`Device deactivated: ${device.deviceId}, reason: ${reason}`);

  return updated;
}

/**
 * Revoke device (permanent)
 */
export async function revokeDevice(id: string, reason: string): Promise<any> {
  const device = await prisma.device.findUnique({
    where: { id },
  });

  if (!device) {
    throw new AppError('Device not found', 404);
  }

  // Revoke all sessions
  await prisma.deviceSession.deleteMany({
    where: { deviceId: id },
  });

  // Update status
  const updated = await prisma.device.update({
    where: { id },
    data: {
      status: 'REVOKED',
      updatedAt: new Date(),
    },
  });

  // Revoke on blockchain
  if (process.env.BLOCKCHAIN_ENABLED === 'true' && device.blockchainTxId) {
    try {
      const { revokeDeviceOnChain } = await import('./blockchain');
      await revokeDeviceOnChain(device.deviceId);
    } catch (error) {
      logger.error('Failed to revoke device on blockchain:', error);
    }
  }

  logger.warn(`Device revoked: ${device.deviceId}, reason: ${reason}`);

  return updated;
}

/**
 * Reactivate device
 */
export async function reactivateDevice(id: string): Promise<any> {
  const device = await prisma.device.findUnique({
    where: { id },
  });

  if (!device) {
    throw new AppError('Device not found', 404);
  }

  if (device.status === 'REVOKED') {
    throw new AppError('Cannot reactivate revoked device', 400);
  }

  // Generate new token
  const deviceToken = await generateDeviceToken(device.deviceId, device.publicKey);

  const updated = await prisma.device.update({
    where: { id },
    data: {
      status: 'REGISTERED',
      deviceToken,
      updatedAt: new Date(),
    },
  });

  logger.info(`Device reactivated: ${device.deviceId}`);

  return { device: updated, token: deviceToken };
}

// ============================================================================
// EXPORT
// ============================================================================

export const deviceService = {
  registerDevice,
  activateDevice,
  generateAuthChallenge,
  verifyAuthResponse,
  getDeviceById,
  getDeviceByDeviceId,
  listDevices,
  updateDevice,
  deactivateDevice,
  revokeDevice,
  reactivateDevice,
};
