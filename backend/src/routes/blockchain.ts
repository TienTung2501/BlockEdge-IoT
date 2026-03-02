/**
 * Blockchain Routes
 * 
 * Endpoints:
 * - GET /api/blockchain/status - Get blockchain connection status
 * - GET /api/blockchain/device/:deviceId - Get device identity from blockchain
 * - GET /api/blockchain/session/:sessionId - Get session from blockchain
 * - GET /api/blockchain/policy/:policyId - Get policy from blockchain
 * - POST /api/blockchain/verify/device - Verify device identity
 * - POST /api/blockchain/verify/session - Verify session key
 * - POST /api/blockchain/verify/policy - Verify policy integrity
 * - GET /api/blockchain/transactions - List recent transactions
 * - GET /api/blockchain/transaction/:txHash - Get transaction details
 */

import { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import {
  authenticate,
  requireOperator,
  asyncHandler,
  AppError,
  ValidationError,
} from '../middleware';
import { blockchainService } from '../services/blockchain';
import { logger } from '../utils/logger';

const router = Router();

// ============================================================================
// HELPERS
// ============================================================================

function handleValidationErrors(req: Request) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError('Validation failed', errors.array());
  }
}

// ============================================================================
// ROUTES
// ============================================================================

/**
 * Get blockchain connection status
 * GET /api/blockchain/status
 */
router.get(
  '/status',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const status = await blockchainService.getNetworkStatus();

    res.json({
      success: true,
      data: {
        ...status,
        network: process.env.CARDANO_NETWORK || 'preprod',
        contracts: {
          identityRegistry: process.env.IDENTITY_REGISTRY_ADDRESS ? 'configured' : 'not configured',
          sessionKeyRegistry: process.env.SESSION_KEY_REGISTRY_ADDRESS ? 'configured' : 'not configured',
          hobacController: process.env.HOBAC_CONTROLLER_ADDRESS ? 'configured' : 'not configured',
        },
      },
    });
  })
);

/**
 * Get device identity from blockchain
 * GET /api/blockchain/device/:deviceId
 */
router.get(
  '/device/:deviceId',
  authenticate,
  [param('deviceId').notEmpty()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { deviceId } = req.params;

    const identity = await blockchainService.getDeviceIdentity(deviceId);

    if (!identity) {
      throw new AppError('Device identity not found on blockchain', 404);
    }

    res.json({
      success: true,
      data: identity,
    });
  })
);

/**
 * Get session from blockchain
 * GET /api/blockchain/session/:sessionId
 */
router.get(
  '/session/:sessionId',
  authenticate,
  [param('sessionId').notEmpty()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { sessionId } = req.params;

    const session = await blockchainService.getSessionKey(sessionId);

    if (!session) {
      throw new AppError('Session not found on blockchain', 404);
    }

    res.json({
      success: true,
      data: session,
    });
  })
);

/**
 * Get policy from blockchain
 * GET /api/blockchain/policy/:policyId
 */
router.get(
  '/policy/:policyId',
  authenticate,
  [param('policyId').isUUID()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { policyId } = req.params;

    const policy = await blockchainService.getPolicyFromBlockchain(policyId);

    if (!policy) {
      throw new AppError('Policy not found on blockchain', 404);
    }

    res.json({
      success: true,
      data: policy,
    });
  })
);

/**
 * Verify device identity
 * POST /api/blockchain/verify/device
 */
router.post(
  '/verify/device',
  authenticate,
  [
    body('deviceId').notEmpty(),
    body('publicKey').notEmpty(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { deviceId, publicKey } = req.body;

    const result = await blockchainService.verifyDeviceIdentity(deviceId, publicKey);

    res.json({
      success: true,
      data: {
        verified: result.verified,
        onChain: result.onChain,
        publicKeyMatch: result.publicKeyMatch,
        status: result.status,
      },
    });
  })
);

/**
 * Verify session key
 * POST /api/blockchain/verify/session
 */
router.post(
  '/verify/session',
  authenticate,
  [
    body('sessionId').notEmpty(),
    body('deviceId').notEmpty(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { sessionId, deviceId } = req.body;

    const result = await blockchainService.verifySessionKey(sessionId, deviceId);

    res.json({
      success: true,
      data: {
        verified: result.verified,
        active: result.active,
        expired: result.expired,
      },
    });
  })
);

/**
 * Verify policy integrity
 * POST /api/blockchain/verify/policy
 */
router.post(
  '/verify/policy',
  authenticate,
  [
    body('policyId').isUUID(),
    body('policyHash').notEmpty(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { policyId, policyHash } = req.body;

    const result = await blockchainService.verifyPolicyHash(policyId, policyHash);

    res.json({
      success: true,
      data: {
        verified: result.verified,
        onChain: result.onChain,
        hashMatch: result.hashMatch,
      },
    });
  })
);

/**
 * List recent transactions
 * GET /api/blockchain/transactions
 */
router.get(
  '/transactions',
  authenticate,
  [
    query('type').optional().isIn(['device', 'session', 'policy']),
    query('limit').optional().isInt({ min: 1, max: 50 }),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const type = req.query.type as string | undefined;
    const limit = parseInt(req.query.limit as string) || 20;

    const transactions = await blockchainService.getRecentTransactions(type, limit);

    res.json({
      success: true,
      data: transactions,
    });
  })
);

/**
 * Get transaction details
 * GET /api/blockchain/transaction/:txHash
 */
router.get(
  '/transaction/:txHash',
  authenticate,
  [param('txHash').isHexadecimal().isLength({ min: 64, max: 64 })],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { txHash } = req.params;

    const transaction = await blockchainService.getTransaction(txHash);

    if (!transaction) {
      throw new AppError('Transaction not found', 404);
    }

    res.json({
      success: true,
      data: transaction,
    });
  })
);

/**
 * Register device on blockchain (admin/operator only)
 * POST /api/blockchain/register/device
 */
router.post(
  '/register/device',
  authenticate,
  requireOperator,
  [
    body('deviceId').notEmpty(),
    body('publicKey').notEmpty(),
    body('deviceType').notEmpty(),
    body('metadata').optional().isObject(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { deviceId, publicKey, deviceType } = req.body;

    const txHash = await blockchainService.registerDeviceIdentity({
      deviceId,
      publicKey,
      type: deviceType,
    });

    logger.info(`Device registered on blockchain: ${deviceId}, tx: ${txHash}`);

    res.status(201).json({
      success: true,
      data: {
        deviceId,
        transactionHash: txHash,
        network: process.env.CARDANO_NETWORK || 'preprod',
        status: 'pending',
        message: 'Transaction submitted. Wait for confirmation.',
      },
    });
  })
);

/**
 * Create session key on blockchain
 * POST /api/blockchain/session
 */
router.post(
  '/session',
  authenticate,
  requireOperator,
  [
    body('sessionId').notEmpty(),
    body('deviceId').notEmpty(),
    body('edgeServerId').notEmpty(),
    body('expiresAt').isISO8601(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { sessionId, deviceId, edgeServerId, expiresAt } = req.body;

    const txHash = await blockchainService.registerSessionKey({
      sessionId,
      deviceId,
      edgeServerId,
      expiresAt: new Date(expiresAt),
    });

    logger.info(`Session key registered on blockchain: ${sessionId}, tx: ${txHash}`);

    res.status(201).json({
      success: true,
      data: {
        sessionId,
        transactionHash: txHash,
        network: process.env.CARDANO_NETWORK || 'preprod',
        status: 'pending',
      },
    });
  })
);

/**
 * Revoke session on blockchain
 * DELETE /api/blockchain/session/:sessionId
 */
router.delete(
  '/session/:sessionId',
  authenticate,
  requireOperator,
  [param('sessionId').notEmpty()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { sessionId } = req.params;

    const txHash = await blockchainService.revokeSessionKey(sessionId);

    logger.info(`Session revoked on blockchain: ${sessionId}, tx: ${txHash}`);

    res.json({
      success: true,
      data: {
        sessionId,
        transactionHash: txHash,
        status: 'revoked',
      },
    });
  })
);

/**
 * Get UTXO balance for contract
 * GET /api/blockchain/utxos/:contract
 */
router.get(
  '/utxos/:contract',
  authenticate,
  requireOperator,
  [param('contract').isIn(['identity', 'session', 'policy'])],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { contract } = req.params;

    const utxos = await blockchainService.getContractUtxos(contract);

    res.json({
      success: true,
      data: {
        contract,
        utxoCount: utxos.length,
        utxos: utxos.map((utxo: any) => ({
          txHash: utxo.tx_hash,
          outputIndex: utxo.output_index,
          amount: utxo.amount,
          datum: utxo.inline_datum,
        })),
      },
    });
  })
);

export default router;
