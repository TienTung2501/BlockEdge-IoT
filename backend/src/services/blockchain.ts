/**
 * Blockchain Service
 * 
 * Integration with Cardano blockchain via Blockfrost API
 * Handles:
 * - Device identity registration on-chain
 * - Session key commitments
 * - HoBAC policy anchoring
 * - Transaction building and submission
 */

import axios, { AxiosInstance } from 'axios';
import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';
import { sha256, bytesToHex, hexToBytes } from './crypto';

// ============================================================================
// CONFIGURATION
// ============================================================================

const BLOCKFROST_API_URL = process.env.BLOCKFROST_API_URL || 'https://cardano-preprod.blockfrost.io/api';
const BLOCKFROST_API_KEY = process.env.BLOCKFROST_API_KEY || '';
const NETWORK = process.env.CARDANO_NETWORK || 'preprod';

// Smart contract addresses
const IDENTITY_REGISTRY_ADDRESS = process.env.IDENTITY_REGISTRY_ADDRESS || '';
const SESSION_REGISTRY_ADDRESS = process.env.SESSION_REGISTRY_ADDRESS || '';
const HOBAC_CONTROLLER_ADDRESS = process.env.HOBAC_CONTROLLER_ADDRESS || '';

// ============================================================================
// INTERFACES
// ============================================================================

export interface DeviceIdentityDatum {
  deviceId: string;
  publicKey: string;
  deviceType: DeviceType;
  registrationTimestamp: number;
  isActive: boolean;
  metadataHash: string;
}

export enum DeviceType {
  EdgeNode = 'EdgeNode',
  SensorNode = 'SensorNode',
  Gateway = 'Gateway',
  EdgeServer = 'EdgeServer',
}

export interface SessionKeyDatum {
  sessionId: string;
  initiatorId: string;
  responderId: string;
  keyCommitment: string;
  state: SessionState;
  createdAt: number;
  expiresAt: number;
}

export enum SessionState {
  Pending = 'Pending',
  Active = 'Active',
  Expired = 'Expired',
  Revoked = 'Revoked',
}

export interface HoBACPolicyDatum {
  policyId: string;
  policyName: string;
  rules: PolicyRule[];
  combiningAlgorithm: string;
  validFrom: number;
  validUntil: number;
  isActive: boolean;
}

export interface PolicyRule {
  ruleId: string;
  subjectConditions: Condition[];
  objectConditions: Condition[];
  contextConditions: Condition[];
  allowedOperations: string[];
  effect: boolean;
  priority: number;
}

export interface Condition {
  attributeId: string;
  operator: string;
  expectedValue: string;
}

export interface TransactionResult {
  txHash: string;
  status: 'submitted' | 'confirmed' | 'failed';
  blockHeight?: number;
  slot?: number;
}

export interface UTxO {
  txHash: string;
  outputIndex: number;
  address: string;
  amount: { unit: string; quantity: string }[];
  dataHash?: string;
  inlineDatum?: any;
  datum?: any; // Parsed datum from inlineDatum
}

// ============================================================================
// BLOCKFROST CLIENT
// ============================================================================

class BlockfrostClient {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: BLOCKFROST_API_URL,
      headers: {
        'project_id': BLOCKFROST_API_KEY,
        'Content-Type': 'application/json',
      },
    });
  }

  /**
   * Check API health
   */
  async health(): Promise<boolean> {
    try {
      const response = await this.api.get('/health');
      return response.data.is_healthy === true;
    } catch {
      return false;
    }
  }

  /**
   * Get current protocol parameters
   */
  async getProtocolParameters(): Promise<any> {
    const response = await this.api.get('/epochs/latest/parameters');
    return response.data;
  }

  /**
   * Get UTxOs at address
   */
  async getUtxos(address: string): Promise<UTxO[]> {
    try {
      const response = await this.api.get(`/addresses/${address}/utxos`);
      return response.data;
    } catch (error: any) {
      if (error.response?.status === 404) {
        return [];
      }
      throw error;
    }
  }

  /**
   * Get transaction details
   */
  async getTransaction(txHash: string): Promise<any> {
    const response = await this.api.get(`/txs/${txHash}`);
    return response.data;
  }

  /**
   * Submit transaction
   */
  async submitTransaction(signedTx: string): Promise<string> {
    const response = await this.api.post('/tx/submit', signedTx, {
      headers: { 'Content-Type': 'application/cbor' },
    });
    return response.data;
  }

  /**
   * Get datum by hash
   */
  async getDatum(datumHash: string): Promise<any> {
    const response = await this.api.get(`/scripts/datum/${datumHash}`);
    return response.data;
  }

  /**
   * Get script by hash
   */
  async getScript(scriptHash: string): Promise<any> {
    const response = await this.api.get(`/scripts/${scriptHash}`);
    return response.data;
  }

  /**
   * Get current tip
   */
  async getTip(): Promise<{ slot: number; block: string; epoch: number }> {
    const response = await this.api.get('/blocks/latest');
    return {
      slot: response.data.slot,
      block: response.data.hash,
      epoch: response.data.epoch,
    };
  }
}

const blockfrost = new BlockfrostClient();

// ============================================================================
// DEVICE IDENTITY REGISTRY
// ============================================================================

/**
 * Register device identity on blockchain
 * 
 * Flow:
 * 1. Build datum with device info
 * 2. Create transaction with datum attached
 * 3. Submit to blockchain
 * 4. Return transaction hash
 */
export async function registerDeviceOnChain(device: {
  id: string;
  deviceId: string;
  publicKey: string;
  type: string;
}): Promise<string> {
  logger.info(`Registering device on chain: ${device.deviceId}`);

  // Create datum
  const datum: DeviceIdentityDatum = {
    deviceId: device.deviceId,
    publicKey: device.publicKey,
    deviceType: mapDeviceType(device.type),
    registrationTimestamp: Date.now(),
    isActive: true,
    metadataHash: bytesToHex(sha256(new TextEncoder().encode(JSON.stringify(device)))),
  };

  // In production: Build proper Cardano transaction
  // For now, simulate with a hash
  const txHash = await simulateTransaction('register_device', datum);

  // Store reference
  await prisma.device.update({
    where: { id: device.id },
    data: {
      blockchainTxId: txHash,
      identityDatum: datum as any,
    },
  });

  logger.info(`Device registered on chain: ${txHash}`);
  return txHash;
}

/**
 * Revoke device identity on blockchain
 */
export async function revokeDeviceOnChain(deviceId: string): Promise<string> {
  logger.info(`Revoking device on chain: ${deviceId}`);

  const device = await prisma.device.findUnique({
    where: { deviceId },
  });

  if (!device?.blockchainTxId) {
    throw new Error('Device not registered on blockchain');
  }

  const txHash = await simulateTransaction('revoke_device', { deviceId });

  await prisma.device.update({
    where: { deviceId },
    data: { status: 'REVOKED' },
  });

  return txHash;
}

/**
 * Verify device identity on blockchain
 */
export async function verifyDeviceOnChain(
  deviceId: string,
  publicKey: string
): Promise<{ verified: boolean; datum?: DeviceIdentityDatum }> {
  const device = await prisma.device.findUnique({
    where: { deviceId },
  });

  if (!device?.blockchainTxId) {
    return { verified: false };
  }

  // In production: Query blockchain for datum
  const datum = device.identityDatum as unknown as DeviceIdentityDatum;
  
  if (!datum) {
    return { verified: false };
  }

  const verified = datum.publicKey === publicKey && datum.isActive;
  return { verified, datum };
}

// ============================================================================
// SESSION KEY REGISTRY
// ============================================================================

/**
 * Register session key commitment on blockchain
 * 
 * Flow:
 * 1. Device initiates session (Phase 1)
 * 2. Commitment hash stored on-chain
 * 3. Edge server accepts (Phase 2)
 * 4. Session becomes active (Phase 3)
 */
export async function registerSessionOnChain(session: {
  sessionId: string;
  initiatorId: string;
  responderId: string;
  keyCommitment: string;
  expiresAt: Date;
}): Promise<string> {
  logger.info(`Registering session on chain: ${session.sessionId}`);

  const datum: SessionKeyDatum = {
    sessionId: session.sessionId,
    initiatorId: session.initiatorId,
    responderId: session.responderId,
    keyCommitment: session.keyCommitment,
    state: SessionState.Pending,
    createdAt: Date.now(),
    expiresAt: session.expiresAt.getTime(),
  };

  const txHash = await simulateTransaction('initiate_session', datum);

  logger.info(`Session registered on chain: ${txHash}`);
  return txHash;
}

/**
 * Activate session on blockchain
 */
export async function activateSessionOnChain(sessionId: string): Promise<string> {
  logger.info(`Activating session on chain: ${sessionId}`);

  const txHash = await simulateTransaction('activate_session', {
    sessionId,
    state: SessionState.Active,
  });

  return txHash;
}

/**
 * Revoke session on blockchain
 */
export async function revokeSessionOnChain(
  sessionId: string,
  reason: string
): Promise<string> {
  logger.info(`Revoking session on chain: ${sessionId}, reason: ${reason}`);

  const txHash = await simulateTransaction('revoke_session', {
    sessionId,
    reason,
    state: SessionState.Revoked,
  });

  return txHash;
}

// ============================================================================
// HOBAC POLICY CONTROLLER
// ============================================================================

/**
 * Register HoBAC policy on blockchain
 */
export async function registerPolicyOnChain(policy: {
  id: string;
  name: string;
  policy: any;
  validFrom?: Date;
  validUntil?: Date;
}): Promise<string> {
  logger.info(`Registering policy on chain: ${policy.name}`);

  const datum: HoBACPolicyDatum = {
    policyId: policy.id,
    policyName: policy.name,
    rules: policy.policy.rules || [],
    combiningAlgorithm: policy.policy.combiningAlgorithm || 'deny-overrides',
    validFrom: policy.validFrom?.getTime() || Date.now(),
    validUntil: policy.validUntil?.getTime() || Date.now() + 365 * 24 * 60 * 60 * 1000,
    isActive: true,
  };

  const txHash = await simulateTransaction('add_policy', datum);

  await prisma.accessPolicy.update({
    where: { id: policy.id },
    data: { blockchainTxId: txHash },
  });

  logger.info(`Policy registered on chain: ${txHash}`);
  return txHash;
}

/**
 * Evaluate access on blockchain (for audit trail)
 */
export async function evaluateAccessOnChain(request: {
  subjectId: string;
  objectId: string;
  action: string;
  context?: Record<string, any>;
}): Promise<{ decision: 'permit' | 'deny'; txHash: string }> {
  // In production: This would be a read-only query
  // The actual evaluation happens off-chain for performance
  // Blockchain stores audit trail
  
  const txHash = await simulateTransaction('evaluate_access', {
    ...request,
    timestamp: Date.now(),
  });

  // For demo, always permit
  return { decision: 'permit', txHash };
}

// ============================================================================
// UTXO MANAGEMENT
// ============================================================================

/**
 * Get UTxOs for identity registry
 */
export async function getIdentityRegistryUtxos(): Promise<UTxO[]> {
  if (!IDENTITY_REGISTRY_ADDRESS) {
    return [];
  }
  return blockfrost.getUtxos(IDENTITY_REGISTRY_ADDRESS);
}

/**
 * Get UTxOs for session registry
 */
export async function getSessionRegistryUtxos(): Promise<UTxO[]> {
  if (!SESSION_REGISTRY_ADDRESS) {
    return [];
  }
  return blockfrost.getUtxos(SESSION_REGISTRY_ADDRESS);
}

/**
 * Get UTxOs for HoBAC controller
 */
export async function getHoBACControllerUtxos(): Promise<UTxO[]> {
  if (!HOBAC_CONTROLLER_ADDRESS) {
    return [];
  }
  return blockfrost.getUtxos(HOBAC_CONTROLLER_ADDRESS);
}

// ============================================================================
// TRANSACTION MONITORING
// ============================================================================

/**
 * Check transaction confirmation status
 */
export async function checkTransactionStatus(
  txHash: string
): Promise<TransactionResult> {
  try {
    const tx = await blockfrost.getTransaction(txHash);
    return {
      txHash,
      status: 'confirmed',
      blockHeight: tx.block_height,
      slot: tx.slot,
    };
  } catch (error: any) {
    if (error.response?.status === 404) {
      return { txHash, status: 'submitted' };
    }
    return { txHash, status: 'failed' };
  }
}

/**
 * Wait for transaction confirmation
 */
export async function waitForConfirmation(
  txHash: string,
  maxAttempts: number = 60,
  intervalMs: number = 5000
): Promise<TransactionResult> {
  for (let i = 0; i < maxAttempts; i++) {
    const result = await checkTransactionStatus(txHash);
    
    if (result.status === 'confirmed' || result.status === 'failed') {
      return result;
    }
    
    await new Promise(resolve => setTimeout(resolve, intervalMs));
  }
  
  return { txHash, status: 'submitted' };
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function mapDeviceType(type: string): DeviceType {
  const mapping: Record<string, DeviceType> = {
    'SENSOR': DeviceType.SensorNode,
    'GATEWAY': DeviceType.Gateway,
    'CONTROLLER': DeviceType.EdgeNode,
    'ACTUATOR': DeviceType.EdgeNode,
    'OTHER': DeviceType.EdgeNode,
  };
  return mapping[type] || DeviceType.EdgeNode;
}

/**
 * Simulate transaction for development
 * In production: Use proper Cardano transaction building
 */
async function simulateTransaction(action: string, datum: any): Promise<string> {
  // Generate deterministic hash for simulation
  const payload = JSON.stringify({ action, datum, timestamp: Date.now() });
  const hash = bytesToHex(sha256(new TextEncoder().encode(payload)));
  
  // Log for development
  logger.debug(`Simulated tx: ${action}`, { hash, datum });
  
  return hash;
}

// ============================================================================
// BLOCKCHAIN HEALTH & INFO
// ============================================================================

export async function getBlockchainHealth(): Promise<{
  healthy: boolean;
  network: string;
  tip?: { slot: number; block: string; epoch: number };
}> {
  const healthy = await blockfrost.health();
  
  if (!healthy) {
    return { healthy: false, network: NETWORK };
  }
  
  const tip = await blockfrost.getTip();
  return { healthy: true, network: NETWORK, tip };
}

export async function getProtocolParameters(): Promise<any> {
  return blockfrost.getProtocolParameters();
}

// ============================================================================
// ADDITIONAL BLOCKCHAIN METHODS
// ============================================================================

/**
 * Get network status
 */
export async function getNetworkStatus(): Promise<{
  network: string;
  healthy: boolean;
  latestBlock?: { slot: number; hash: string; epoch: number };
  syncProgress?: number;
}> {
  try {
    const health = await getBlockchainHealth();
    return {
      network: NETWORK,
      healthy: health.healthy,
      latestBlock: health.tip ? {
        slot: health.tip.slot,
        hash: health.tip.block,
        epoch: health.tip.epoch,
      } : undefined,
      syncProgress: 100,
    };
  } catch (error) {
    return { network: NETWORK, healthy: false };
  }
}

/**
 * Get device identity from blockchain
 */
export async function getDeviceIdentity(deviceId: string): Promise<{
  deviceId: string;
  publicKey: string;
  status: string;
  registeredAt: number;
} | null> {
  const utxos = await getIdentityRegistryUtxos();
  for (const utxo of utxos) {
    if (utxo.datum?.deviceId === deviceId) {
      return {
        deviceId: utxo.datum.deviceId,
        publicKey: utxo.datum.publicKey,
        status: utxo.datum.status,
        registeredAt: utxo.datum.registeredAt,
      };
    }
  }
  return null;
}

/**
 * Get session key from blockchain
 */
export async function getSessionKey(sessionId: string): Promise<{
  sessionId: string;
  deviceId: string;
  edgeServerId: string;
  status: string;
  createdAt: number;
  expiresAt: number;
} | null> {
  const utxos = await getSessionRegistryUtxos();
  for (const utxo of utxos) {
    if (utxo.datum?.sessionId === sessionId) {
      return {
        sessionId: utxo.datum.sessionId,
        deviceId: utxo.datum.deviceId,
        edgeServerId: utxo.datum.edgeServerId,
        status: utxo.datum.status,
        createdAt: utxo.datum.createdAt,
        expiresAt: utxo.datum.expiresAt,
      };
    }
  }
  return null;
}

/**
 * Get policy from blockchain
 */
export async function getPolicyFromBlockchain(policyId: string): Promise<{
  policyId: string;
  policyHash: string;
  isActive: boolean;
  createdAt: number;
} | null> {
  const utxos = await getHoBACControllerUtxos();
  for (const utxo of utxos) {
    if (utxo.datum?.policyId === policyId) {
      return {
        policyId: utxo.datum.policyId,
        policyHash: utxo.datum.policyHash,
        isActive: utxo.datum.isActive,
        createdAt: utxo.datum.createdAt,
      };
    }
  }
  return null;
}

/**
 * Verify device identity
 */
export async function verifyDeviceIdentity(deviceId: string, publicKey: string): Promise<{
  verified: boolean;
  onChain: boolean;
  publicKeyMatch: boolean;
  status?: string;
}> {
  const identity = await getDeviceIdentity(deviceId);
  if (!identity) {
    return { verified: false, onChain: false, publicKeyMatch: false };
  }
  const publicKeyMatch = identity.publicKey === publicKey;
  return {
    verified: publicKeyMatch && identity.status === 'Active',
    onChain: true,
    publicKeyMatch,
    status: identity.status,
  };
}

/**
 * Verify session key
 */
export async function verifySessionKey(sessionId: string, deviceId: string): Promise<{
  verified: boolean;
  active: boolean;
  expired: boolean;
}> {
  const session = await getSessionKey(sessionId);
  if (!session || session.deviceId !== deviceId) {
    return { verified: false, active: false, expired: false };
  }
  const now = Date.now();
  const expired = session.expiresAt < now;
  return {
    verified: true,
    active: session.status === 'Active' && !expired,
    expired,
  };
}

/**
 * Verify policy hash
 */
export async function verifyPolicyHash(policyId: string, policyHash: string): Promise<{
  verified: boolean;
  onChain: boolean;
  hashMatch: boolean;
}> {
  const policy = await getPolicyFromBlockchain(policyId);
  if (!policy) {
    return { verified: false, onChain: false, hashMatch: false };
  }
  const hashMatch = policy.policyHash === policyHash;
  return {
    verified: hashMatch && policy.isActive,
    onChain: true,
    hashMatch,
  };
}

/**
 * Get recent transactions (from database, as blockchain doesn't store all)
 */
export async function getRecentTransactions(type?: string, limit: number = 20): Promise<any[]> {
  const where = type ? { type } : {};
  const txs = await prisma.blockchainTransaction.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  return txs;
}

/**
 * Get transaction by hash
 */
export async function getTransactionInfo(txHash: string): Promise<any | null> {
  try {
    const tx = await blockfrost.getTransaction(txHash);
    return tx;
  } catch {
    return null;
  }
}

/**
 * Register device identity (alias for registerDeviceOnChain)
 */
export async function registerDeviceIdentity(device: {
  deviceId: string;
  publicKey: string;
  type: string;
}): Promise<string> {
  return registerDeviceOnChain({
    id: device.deviceId,
    deviceId: device.deviceId,
    publicKey: device.publicKey,
    type: device.type,
  });
}

/**
 * Register session key on blockchain
 */
export async function registerSessionKey(session: {
  sessionId: string;
  deviceId: string;
  edgeServerId: string;
  expiresAt: Date;
}): Promise<string> {
  // Map to the expected signature
  return registerSessionOnChain({
    sessionId: session.sessionId,
    initiatorId: session.deviceId,
    responderId: session.edgeServerId,
    keyCommitment: '', // Will be generated
    expiresAt: session.expiresAt,
  });
}

/**
 * Revoke session key
 */
export async function revokeSessionKey(sessionId: string): Promise<string> {
  return revokeSessionOnChain(sessionId, 'User requested revocation');
}

/**
 * Anchor policy hash to blockchain
 */
export async function anchorPolicyHash(policyId: string, policyHash: string): Promise<string> {
  return registerPolicyOnChain({
    id: policyId,
    name: `Policy-${policyId}`,
    policy: { hash: policyHash },
  });
}

/**
 * Get contract UTxOs by name
 */
export async function getContractUtxos(contract: string): Promise<any[]> {
  switch (contract.toLowerCase()) {
    case 'identity':
      return getIdentityRegistryUtxos();
    case 'session':
      return getSessionRegistryUtxos();
    case 'hobac':
      return getHoBACControllerUtxos();
    default:
      return [];
  }
}

// ============================================================================
// EXPORTS
// ============================================================================

export const blockchainService = {
  // Device Identity
  registerDeviceOnChain,
  revokeDeviceOnChain,
  verifyDeviceOnChain,
  
  // Session Keys
  registerSessionOnChain,
  activateSessionOnChain,
  revokeSessionOnChain,
  
  // HoBAC Policies
  registerPolicyOnChain,
  evaluateAccessOnChain,
  
  // UTxO Management
  getIdentityRegistryUtxos,
  getSessionRegistryUtxos,
  getHoBACControllerUtxos,
  
  // Transaction Monitoring
  checkTransactionStatus,
  waitForConfirmation,
  
  // Health & Info
  getBlockchainHealth,
  getProtocolParameters,
  
  // Additional methods
  getNetworkStatus,
  getDeviceIdentity,
  getSessionKey,
  getPolicyFromBlockchain,
  verifyDeviceIdentity,
  verifySessionKey,
  verifyPolicyHash,
  getRecentTransactions,
  getTransaction: getTransactionInfo,
  registerDeviceIdentity,
  registerSessionKey,
  revokeSessionKey,
  anchorPolicyHash,
  getContractUtxos,
};
