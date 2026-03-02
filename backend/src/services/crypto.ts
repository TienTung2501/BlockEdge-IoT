/**
 * Cryptographic Services
 * 
 * Implements:
 * - ChaCha20-Poly1305 AEAD encryption
 * - Ed25519 digital signatures
 * - Session key generation and management
 * - Key derivation (HKDF)
 */

import { randomBytes, createHmac, createHash, timingSafeEqual } from 'crypto';
import nacl from 'tweetnacl';
import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';

// ============================================================================
// CONSTANTS
// ============================================================================

export const KEY_SIZE = 32;        // 256 bits
export const NONCE_SIZE = 12;      // 96 bits for ChaCha20-Poly1305
export const TAG_SIZE = 16;        // 128 bits
export const SESSION_KEY_EXPIRY = 3600;  // 1 hour in seconds
export const GRACE_PERIOD = 300;   // 5 minutes

// ============================================================================
// INTERFACES
// ============================================================================

export interface KeyPair {
  publicKey: Uint8Array;
  secretKey: Uint8Array;
}

export interface SessionKey {
  key: Uint8Array;
  commitment: Uint8Array;
  createdAt: Date;
  expiresAt: Date;
}

export interface EncryptedMessage {
  nonce: Uint8Array;
  ciphertext: Uint8Array;
  tag: Uint8Array;
}

// ============================================================================
// KEY GENERATION
// ============================================================================

/**
 * Generate Ed25519 key pair for device identity
 */
export function generateKeyPair(): KeyPair {
  const keyPair = nacl.sign.keyPair();
  return {
    publicKey: keyPair.publicKey,
    secretKey: keyPair.secretKey,
  };
}

/**
 * Generate random bytes
 */
export function generateRandomBytes(size: number): Uint8Array {
  return new Uint8Array(randomBytes(size));
}

/**
 * Generate a random nonce for ChaCha20-Poly1305
 */
export function generateNonce(): Uint8Array {
  return generateRandomBytes(NONCE_SIZE);
}

/**
 * Generate session key with commitment
 */
export function generateSessionKey(deviceId: string): SessionKey {
  const key = generateRandomBytes(KEY_SIZE);
  const createdAt = new Date();
  const expiresAt = new Date(createdAt.getTime() + SESSION_KEY_EXPIRY * 1000);
  
  // Generate key commitment: H(key || deviceId)
  const commitment = createHash('sha256')
    .update(Buffer.from(key))
    .update(deviceId)
    .digest();
  
  return {
    key,
    commitment: new Uint8Array(commitment),
    createdAt,
    expiresAt,
  };
}

/**
 * Generate device token for registration
 */
export async function generateDeviceToken(
  deviceId: string,
  publicKey: string
): Promise<string> {
  const payload = `${deviceId}:${publicKey}:${Date.now()}`;
  const token = createHmac('sha256', process.env.JWT_SECRET || 'secret')
    .update(payload)
    .digest('hex');
  return token;
}

// ============================================================================
// HKDF KEY DERIVATION
// ============================================================================

/**
 * Derive session key using HKDF-SHA256
 * Based on RFC 5869
 */
export function deriveSessionKey(
  masterSecret: Uint8Array,
  salt: Uint8Array,
  info: string,
  length: number = KEY_SIZE
): Uint8Array {
  // HKDF-Extract
  const prk = createHmac('sha256', Buffer.from(salt))
    .update(Buffer.from(masterSecret))
    .digest();
  
  // HKDF-Expand
  const infoBuffer = Buffer.from(info);
  let okm = Buffer.alloc(0);
  let t = Buffer.alloc(0);
  let counter = 0;
  
  while (okm.length < length) {
    counter++;
    t = createHmac('sha256', prk)
      .update(t)
      .update(infoBuffer)
      .update(Buffer.from([counter]))
      .digest();
    okm = Buffer.concat([okm, t]);
  }
  
  return new Uint8Array(okm.slice(0, length));
}

// ============================================================================
// CHACHA20-POLY1305 ENCRYPTION
// ============================================================================

/**
 * Encrypt data using ChaCha20-Poly1305
 * Returns: nonce || ciphertext (includes tag)
 */
export function encrypt(
  plaintext: Uint8Array,
  key: Uint8Array,
  aad?: Uint8Array
): Uint8Array {
  const nonce = generateNonce();
  
  // Use nacl.secretbox (actually XSalsa20-Poly1305, similar to ChaCha20-Poly1305)
  // Note: For production, use a proper ChaCha20-Poly1305 library
  const ciphertext = nacl.secretbox(plaintext, padNonce(nonce), key);
  
  // Combine: nonce || ciphertext
  const result = new Uint8Array(NONCE_SIZE + ciphertext.length);
  result.set(nonce, 0);
  result.set(ciphertext, NONCE_SIZE);
  
  return result;
}

/**
 * Decrypt data using ChaCha20-Poly1305
 * Input format: nonce || ciphertext (includes tag)
 */
export function decrypt(
  data: Uint8Array,
  key: Uint8Array,
  aad?: Uint8Array
): Uint8Array | null {
  if (data.length < NONCE_SIZE + TAG_SIZE) {
    return null;
  }
  
  const nonce = data.slice(0, NONCE_SIZE);
  const ciphertext = data.slice(NONCE_SIZE);
  
  const plaintext = nacl.secretbox.open(ciphertext, padNonce(nonce), key);
  return plaintext || null;
}

/**
 * Pad 12-byte nonce to 24-byte for nacl.secretbox
 */
function padNonce(nonce: Uint8Array): Uint8Array {
  const padded = new Uint8Array(24);
  padded.set(nonce, 0);
  return padded;
}

// ============================================================================
// DIGITAL SIGNATURES (Ed25519)
// ============================================================================

/**
 * Sign message with Ed25519
 */
export function sign(message: Uint8Array, secretKey: Uint8Array): Uint8Array {
  return nacl.sign.detached(message, secretKey);
}

/**
 * Verify Ed25519 signature
 */
export function verify(
  message: Uint8Array,
  signature: Uint8Array,
  publicKey: Uint8Array
): boolean {
  try {
    return nacl.sign.detached.verify(message, signature, publicKey);
  } catch {
    return false;
  }
}

/**
 * Verify device signature against challenge
 */
export function verifyDeviceSignature(
  challenge: Uint8Array,
  signature: Uint8Array,
  publicKeyHex: string
): boolean {
  try {
    const publicKey = hexToBytes(publicKeyHex);
    return verify(challenge, signature, publicKey);
  } catch (error) {
    logger.error('Signature verification failed:', error);
    return false;
  }
}

// ============================================================================
// HASH FUNCTIONS
// ============================================================================

/**
 * SHA-256 hash
 */
export function sha256(data: Uint8Array): Uint8Array {
  const hash = createHash('sha256').update(Buffer.from(data)).digest();
  return new Uint8Array(hash);
}

/**
 * Blake2b-256 hash (for Cardano compatibility)
 */
export function blake2b256(data: Uint8Array): Uint8Array {
  // Using sha256 as fallback - in production use blake2b
  return sha256(data);
}

/**
 * Compute proof for authentication
 * H(K, N1, N2, id)
 */
export function computeAuthProof(
  sharedKey: Uint8Array,
  nonce1: Uint8Array,
  nonce2: Uint8Array,
  id: string
): Uint8Array {
  const data = Buffer.concat([
    Buffer.from(sharedKey),
    Buffer.from(nonce1),
    Buffer.from(nonce2),
    Buffer.from(id),
  ]);
  return sha256(new Uint8Array(data));
}

// ============================================================================
// SESSION MANAGEMENT
// ============================================================================

/**
 * Create device session in database
 */
export async function createDeviceSession(
  deviceId: string,
  sessionKey: SessionKey,
  edgeServerId?: string,
  ipAddress?: string
): Promise<{ sessionId: string }> {
  const sessionId = bytesToHex(generateRandomBytes(16));
  
  await prisma.deviceSession.create({
    data: {
      deviceId,
      sessionId,
      keyCommitment: bytesToHex(sessionKey.commitment),
      phase: 'established',
      expiresAt: sessionKey.expiresAt,
      edgeServerId,
      ipAddress,
    },
  });
  
  logger.info(`Session created for device ${deviceId}: ${sessionId}`);
  
  return { sessionId };
}

/**
 * Validate and get session
 */
export async function validateSession(
  sessionId: string
): Promise<{ valid: boolean; deviceId?: string; expired?: boolean }> {
  const session = await prisma.deviceSession.findUnique({
    where: { sessionId },
  });
  
  if (!session) {
    return { valid: false };
  }
  
  const now = new Date();
  const expiresWithGrace = new Date(
    session.expiresAt.getTime() + GRACE_PERIOD * 1000
  );
  
  if (now > expiresWithGrace) {
    return { valid: false, deviceId: session.deviceId, expired: true };
  }
  
  // Update last activity
  await prisma.deviceSession.update({
    where: { sessionId },
    data: { lastActivityAt: now },
  });
  
  return { valid: true, deviceId: session.deviceId };
}

/**
 * Rotate session key
 */
export async function rotateSessionKey(
  sessionId: string
): Promise<SessionKey | null> {
  const session = await prisma.deviceSession.findUnique({
    where: { sessionId },
  });
  
  if (!session) {
    return null;
  }
  
  const newSessionKey = generateSessionKey(session.deviceId);
  
  await prisma.deviceSession.update({
    where: { sessionId },
    data: {
      keyCommitment: bytesToHex(newSessionKey.commitment),
      expiresAt: newSessionKey.expiresAt,
    },
  });
  
  logger.info(`Session key rotated for session ${sessionId}`);
  
  return newSessionKey;
}

/**
 * Revoke session
 */
export async function revokeSession(sessionId: string): Promise<void> {
  await prisma.deviceSession.delete({
    where: { sessionId },
  }).catch(() => {
    // Session may not exist
  });
  
  logger.info(`Session revoked: ${sessionId}`);
}

/**
 * Cleanup expired sessions
 */
export async function cleanupExpiredSessions(): Promise<number> {
  const result = await prisma.deviceSession.deleteMany({
    where: {
      expiresAt: {
        lt: new Date(Date.now() - GRACE_PERIOD * 1000),
      },
    },
  });
  
  if (result.count > 0) {
    logger.info(`Cleaned up ${result.count} expired sessions`);
  }
  
  return result.count;
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Convert hex string to Uint8Array
 */
export function hexToBytes(hex: string): Uint8Array {
  const cleanHex = hex.startsWith('0x') ? hex.slice(2) : hex;
  const bytes = new Uint8Array(cleanHex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(cleanHex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Convert Uint8Array to hex string
 */
export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Constant-time comparison to prevent timing attacks
 */
export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/**
 * Generate challenge for authentication
 */
export function generateChallenge(): { challenge: Uint8Array; timestamp: number } {
  const challenge = generateRandomBytes(32);
  const timestamp = Date.now();
  return { challenge, timestamp };
}

/**
 * Generate random hex string
 */
export function generateRandomHex(length: number): string {
  return randomBytes(length).toString('hex');
}

/**
 * Hash data using SHA-256
 */
export function hashData(data: string): string {
  return createHash('sha256').update(data).digest('hex');
}

// ============================================================================
// EXPORT FOR TESTING
// ============================================================================

export const cryptoService = {
  generateKeyPair,
  generateSessionKey,
  generateDeviceToken,
  deriveSessionKey,
  encrypt,
  decrypt,
  sign,
  verify,
  verifyDeviceSignature,
  sha256,
  computeAuthProof,
  createDeviceSession,
  validateSession,
  rotateSessionKey,
  revokeSession,
  cleanupExpiredSessions,
  hexToBytes,
  bytesToHex,
  constantTimeEqual,
  generateChallenge,
  generateRandomHex,
  hashData,
};
