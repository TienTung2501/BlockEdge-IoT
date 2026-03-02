/**
 * User Management Routes
 * 
 * Endpoints:
 * - GET /api/users - List users (admin only)
 * - GET /api/users/:id - Get user by ID
 * - PUT /api/users/:id - Update user
 * - DELETE /api/users/:id - Delete user (admin only)
 * - PATCH /api/users/:id/role - Change user role (admin only)
 * - PATCH /api/users/:id/status - Activate/deactivate user (admin only)
 * - PUT /api/users/:id/wallet - Update wallet address
 */

import { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { prisma } from '../lib/prisma';
import {
  authenticate,
  requireAdmin,
  asyncHandler,
  AppError,
  ValidationError,
} from '../middleware';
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
 * List all users (admin only)
 * GET /api/users
 */
router.get(
  '/',
  authenticate,
  requireAdmin,
  [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('role').optional().isIn(['ADMIN', 'OPERATOR', 'USER', 'VIEWER']),
    query('search').optional().isString(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const role = req.query.role as string | undefined;
    const search = req.query.search as string | undefined;

    const where: Record<string, unknown> = {};

    if (role) {
      where.role = role;
    }

    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          walletAddress: true,
          createdAt: true,
          lastLoginAt: true,
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.count({ where }),
    ]);

    res.json({
      success: true,
      data: users,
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
 * Get user by ID
 * GET /api/users/:id
 */
router.get(
  '/:id',
  authenticate,
  [param('id').isUUID()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;

    // Users can view themselves, admins can view anyone
    if (req.user!.role !== 'ADMIN' && req.user!.id !== id) {
      throw new AppError('Access denied', 403);
    }

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        walletAddress: true,
        createdAt: true,
        lastLoginAt: true,
        _count: {
          select: {
            devices: true,
          },
        },
      },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    res.json({
      success: true,
      data: user,
    });
  })
);

/**
 * Update user
 * PUT /api/users/:id
 */
router.put(
  '/:id',
  authenticate,
  [
    param('id').isUUID(),
    body('name').optional().trim().notEmpty(),
    body('email').optional().isEmail().normalizeEmail(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;
    const { name, email } = req.body;

    // Users can update themselves, admins can update anyone
    if (req.user!.role !== 'ADMIN' && req.user!.id !== id) {
      throw new AppError('Access denied', 403);
    }

    const updateData: Record<string, unknown> = {};
    if (name) updateData.name = name;
    if (email) updateData.email = email;

    const user = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        walletAddress: true,
      },
    });

    logger.info(`User updated: ${id} by ${req.user?.email}`);

    res.json({
      success: true,
      data: user,
    });
  })
);

/**
 * Delete user (admin only)
 * DELETE /api/users/:id
 */
router.delete(
  '/:id',
  authenticate,
  requireAdmin,
  [param('id').isUUID()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;

    // Prevent self-deletion
    if (req.user!.id === id) {
      throw new AppError('Cannot delete your own account', 400);
    }

    await prisma.user.delete({
      where: { id },
    });

    logger.info(`User deleted: ${id} by ${req.user?.email}`);

    res.json({
      success: true,
      message: 'User deleted successfully',
    });
  })
);

/**
 * Change user role (admin only)
 * PATCH /api/users/:id/role
 */
router.patch(
  '/:id/role',
  authenticate,
  requireAdmin,
  [
    param('id').isUUID(),
    body('role').isIn(['ADMIN', 'OPERATOR', 'USER', 'VIEWER']),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;
    const { role } = req.body;

    // Prevent changing own role
    if (req.user!.id === id) {
      throw new AppError('Cannot change your own role', 400);
    }

    const user = await prisma.user.update({
      where: { id },
      data: { role },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    logger.info(`User role changed: ${id} to ${role} by ${req.user?.email}`);

    res.json({
      success: true,
      data: user,
    });
  })
);

/**
 * Activate/deactivate user (admin only)
 * PATCH /api/users/:id/status
 */
router.patch(
  '/:id/status',
  authenticate,
  requireAdmin,
  [
    param('id').isUUID(),
    body('isActive').isBoolean(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;
    const { isActive } = req.body;

    // Prevent deactivating own account
    if (req.user!.id === id && !isActive) {
      throw new AppError('Cannot deactivate your own account', 400);
    }

    const user = await prisma.user.update({
      where: { id },
      data: { isActive },
      select: {
        id: true,
        email: true,
        name: true,
        isActive: true,
      },
    });

    logger.info(`User ${isActive ? 'activated' : 'deactivated'}: ${id} by ${req.user?.email}`);

    res.json({
      success: true,
      data: user,
    });
  })
);

/**
 * Update wallet address
 * PUT /api/users/:id/wallet
 */
router.put(
  '/:id/wallet',
  authenticate,
  [
    param('id').isUUID(),
    body('walletAddress').notEmpty().isString(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;
    const { walletAddress } = req.body;

    // Users can update their own wallet, admins can update anyone's
    if (req.user!.role !== 'ADMIN' && req.user!.id !== id) {
      throw new AppError('Access denied', 403);
    }

    // Validate Cardano address format (basic check)
    if (!walletAddress.startsWith('addr') && !walletAddress.startsWith('stake')) {
      throw new AppError('Invalid Cardano address format', 400);
    }

    const user = await prisma.user.update({
      where: { id },
      data: { walletAddress },
      select: {
        id: true,
        email: true,
        walletAddress: true,
      },
    });

    logger.info(`Wallet updated for user: ${id}`);

    res.json({
      success: true,
      data: user,
    });
  })
);

export default router;
