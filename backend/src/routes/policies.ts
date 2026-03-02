/**
 * Access Policy Routes (HoBAC)
 * 
 * Endpoints:
 * - GET /api/policies - List policies
 * - GET /api/policies/:id - Get policy by ID
 * - POST /api/policies - Create new policy
 * - PUT /api/policies/:id - Update policy
 * - DELETE /api/policies/:id - Delete policy
 * - POST /api/policies/evaluate - Evaluate access request
 * - POST /api/policies/dry-run - Test policy evaluation
 * - POST /api/policies/:id/anchor - Anchor policy hash on blockchain
 */

import { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { prisma } from '../lib/prisma';
import {
  authenticate,
  requireOperator,
  asyncHandler,
  AppError,
  ValidationError,
} from '../middleware';
import { policyService } from '../services/policy';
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
 * List all policies
 * GET /api/policies
 */
router.get(
  '/',
  authenticate,
  [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('isActive').optional().isBoolean(),
    query('resourceType').optional().isString(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const isActive = req.query.isActive !== undefined
      ? req.query.isActive === 'true'
      : undefined;
    const resourceType = req.query.resourceType as string | undefined;

    const where: Record<string, unknown> = {};
    if (isActive !== undefined) where.isActive = isActive;
    if (resourceType) where.resourceType = resourceType;

    const [policies, total] = await Promise.all([
      prisma.accessPolicy.findMany({
        where,
        select: {
          id: true,
          name: true,
          description: true,
          resourceType: true,
          action: true,
          conditions: true,
          priority: true,
          isActive: true,
          blockchainHash: true,
          createdAt: true,
          updatedAt: true,
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.accessPolicy.count({ where }),
    ]);

    res.json({
      success: true,
      data: policies,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  })
);

/**
 * Get policy by ID
 * GET /api/policies/:id
 */
router.get(
  '/:id',
  authenticate,
  [param('id').isUUID()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;

    const policy = await prisma.accessPolicy.findUnique({
      where: { id },
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!policy) {
      throw new AppError('Policy not found', 404);
    }

    res.json({
      success: true,
      data: policy,
    });
  })
);

/**
 * Create new policy
 * POST /api/policies
 */
router.post(
  '/',
  authenticate,
  requireOperator,
  [
    body('name').trim().notEmpty(),
    body('description').optional().isString(),
    body('resourceType').notEmpty(),
    body('action').notEmpty(),
    body('conditions').isObject(),
    body('priority').optional().isInt({ min: 0, max: 100 }),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { name, description, resourceType, action, conditions, priority = 50 } = req.body;

    // Validate conditions structure
    if (!conditions.subject && !conditions.resource && !conditions.environment) {
      throw new ValidationError('Conditions must specify subject, resource, or environment rules');
    }

    const policy = await prisma.accessPolicy.create({
      data: {
        name,
        description,
        resourceType,
        action,
        conditions,
        priority,
        createdById: req.user!.id,
      },
    });

    logger.info(`Policy created: ${name} by ${req.user?.email}`);

    res.status(201).json({
      success: true,
      data: policy,
    });
  })
);

/**
 * Update policy
 * PUT /api/policies/:id
 */
router.put(
  '/:id',
  authenticate,
  requireOperator,
  [
    param('id').isUUID(),
    body('name').optional().trim().notEmpty(),
    body('description').optional().isString(),
    body('conditions').optional().isObject(),
    body('priority').optional().isInt({ min: 0, max: 100 }),
    body('isActive').optional().isBoolean(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;
    const { name, description, conditions, priority, isActive } = req.body;

    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (conditions !== undefined) updateData.conditions = conditions;
    if (priority !== undefined) updateData.priority = priority;
    if (isActive !== undefined) updateData.isActive = isActive;

    // If conditions changed, invalidate blockchain hash
    if (conditions) {
      updateData.blockchainHash = null;
    }

    const policy = await prisma.accessPolicy.update({
      where: { id },
      data: updateData,
    });

    logger.info(`Policy updated: ${id} by ${req.user?.email}`);

    res.json({
      success: true,
      data: policy,
    });
  })
);

/**
 * Delete policy
 * DELETE /api/policies/:id
 */
router.delete(
  '/:id',
  authenticate,
  requireOperator,
  [param('id').isUUID()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;

    await prisma.accessPolicy.delete({
      where: { id },
    });

    logger.info(`Policy deleted: ${id} by ${req.user?.email}`);

    res.json({
      success: true,
      message: 'Policy deleted successfully',
    });
  })
);

/**
 * Evaluate access request
 * POST /api/policies/evaluate
 */
router.post(
  '/evaluate',
  authenticate,
  [
    body('subject').isObject(),
    body('resource').isObject(),
    body('action').notEmpty(),
    body('environment').optional().isObject(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { subject, resource, action, environment = {} } = req.body;

    const result = await policyService.evaluateAccess({
      subjectId: subject.id || 'unknown',
      subjectType: subject.type || 'user',
      subjectAttributes: subject.attributes || {},
      objectId: resource.id || 'unknown',
      objectType: resource.type || 'device',
      objectAttributes: resource.attributes || {},
      action,
      context: environment,
    });

    // Log access attempt
    await prisma.auditLog.create({
      data: {
        action: `ACCESS_${result.decision.toUpperCase()}`,
        resourceType: resource.type || 'unknown',
        resourceId: resource.id || 'unknown',
        userId: req.user!.id,
        metadata: {
          subject,
          resource,
          action,
          decision: result.decision,
          matchedPolicy: result.matchedPolicyId,
        },
      },
    });

    res.json({
      success: true,
      data: result,
    });
  })
);

/**
 * Dry-run policy evaluation
 * POST /api/policies/dry-run
 */
router.post(
  '/dry-run',
  authenticate,
  requireOperator,
  [
    body('policy').isObject(),
    body('requests').isArray(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { policy, requests } = req.body;

    const results = await Promise.all(
      requests.map(async (request: any) => {
        // Convert request to AccessRequest format
        const accessRequest = {
          subjectId: request.subject?.id || 'unknown',
          subjectType: request.subject?.type || 'user',
          subjectAttributes: request.subject?.attributes || {},
          objectId: request.resource?.id || 'unknown',
          objectType: request.resource?.type || 'device',
          objectAttributes: request.resource?.attributes || {},
          action: request.action,
          context: request.environment || {},
        };
        const result = await policyService.testPolicy(policy, accessRequest);
        return {
          request,
          ...result,
        };
      })
    );

    res.json({
      success: true,
      data: {
        policy: {
          name: policy.name,
          resourceType: policy.resourceType,
          action: policy.action,
        },
        results,
        summary: {
          total: results.length,
          allowed: results.filter((r: any) => r.decision === 'PERMIT').length,
          denied: results.filter((r: any) => r.decision === 'DENY').length,
        },
      },
    });
  })
);

/**
 * Anchor policy hash on blockchain
 * POST /api/policies/:id/anchor
 */
router.post(
  '/:id/anchor',
  authenticate,
  requireOperator,
  [param('id').isUUID()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;

    const policy = await prisma.accessPolicy.findUnique({
      where: { id },
    });

    if (!policy) {
      throw new AppError('Policy not found', 404);
    }

    // Compute policy hash
    const policyHash = policyService.computePolicyHash(policy);

    // Anchor on blockchain
    const txHash = await blockchainService.anchorPolicyHash(
      policy.id,
      policyHash
    );

    // Update policy with blockchain hash
    const updatedPolicy = await prisma.accessPolicy.update({
      where: { id },
      data: {
        blockchainHash: policyHash,
        blockchainTxHash: txHash,
        anchoredAt: new Date(),
      },
    });

    logger.info(`Policy anchored on blockchain: ${id}, tx: ${txHash}`);

    res.json({
      success: true,
      data: {
        policy: updatedPolicy,
        transaction: {
          hash: txHash,
          network: process.env.CARDANO_NETWORK || 'preprod',
        },
      },
    });
  })
);

/**
 * Get policies by resource
 * GET /api/policies/resource/:resourceType/:resourceId
 */
router.get(
  '/resource/:resourceType/:resourceId',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    const { resourceType, resourceId } = req.params;

    const policies = await prisma.accessPolicy.findMany({
      where: {
        resourceType,
        isActive: true,
        OR: [
          { conditions: { path: '$.resource.id', equals: resourceId } },
          { conditions: { path: '$.resource.id', equals: '*' } },
        ],
      },
      orderBy: { priority: 'desc' },
    });

    res.json({
      success: true,
      data: policies,
    });
  })
);

export default router;
