/**
 * Edge Server Routes
 * 
 * Endpoints:
 * - GET /api/edge-servers - List edge servers
 * - GET /api/edge-servers/:id - Get edge server by ID
 * - POST /api/edge-servers - Register new edge server
 * - PUT /api/edge-servers/:id - Update edge server
 * - DELETE /api/edge-servers/:id - Delete edge server
 * - POST /api/edge-servers/:id/heartbeat - Edge server heartbeat
 * - GET /api/edge-servers/:id/devices - Get devices connected to edge server
 * - GET /api/edge-servers/:id/stats - Get edge server statistics
 */

import { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { prisma } from '../lib/prisma';
import {
  authenticate,
  authenticateApiKey,
  requireOperator,
  asyncHandler,
  AppError,
  ValidationError,
} from '../middleware';
import { cryptoService } from '../services/crypto';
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
 * List all edge servers
 * GET /api/edge-servers
 */
router.get(
  '/',
  authenticate,
  [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('status').optional().isIn(['ONLINE', 'OFFLINE', 'MAINTENANCE']),
    query('location').optional().isString(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const status = req.query.status as string | undefined;
    const location = req.query.location as string | undefined;

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (location) where.location = { contains: location, mode: 'insensitive' };

    const [servers, total] = await Promise.all([
      prisma.edgeServer.findMany({
        where,
        select: {
          id: true,
          serverId: true,
          name: true,
          location: true,
          status: true,
          ipAddress: true,
          port: true,
          lastHeartbeat: true,
          capabilities: true,
          createdAt: true,
          _count: {
            select: {
              devices: true,
            },
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.edgeServer.count({ where }),
    ]);

    res.json({
      success: true,
      data: servers,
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
 * Get edge server by ID
 * GET /api/edge-servers/:id
 */
router.get(
  '/:id',
  authenticate,
  [param('id').isUUID()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;

    const server = await prisma.edgeServer.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            devices: true,
          },
        },
      },
    });

    if (!server) {
      throw new AppError('Edge server not found', 404);
    }

    res.json({
      success: true,
      data: server,
    });
  })
);

/**
 * Register new edge server
 * POST /api/edge-servers
 */
router.post(
  '/',
  authenticate,
  requireOperator,
  [
    body('name').trim().notEmpty(),
    body('location').optional().isString(),
    body('ipAddress').isIP(),
    body('port').isInt({ min: 1, max: 65535 }),
    body('capabilities').optional().isObject(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { name, location, ipAddress, port, capabilities = {} } = req.body;

    // Generate unique server ID
    const serverId = `edge_${cryptoService.generateRandomHex(8)}`;

    // Generate API key for the edge server
    const apiKey = cryptoService.generateRandomHex(32);
    const apiKeyHash = cryptoService.hashData(apiKey);

    const server = await prisma.edgeServer.create({
      data: {
        serverId,
        name,
        location,
        ipAddress,
        port,
        capabilities,
        apiKeyHash,
        status: 'OFFLINE',
      },
    });

    logger.info(`Edge server registered: ${serverId} by ${req.user?.email}`);

    res.status(201).json({
      success: true,
      data: {
        ...server,
        apiKey, // Return API key once (client must save it)
      },
      message: 'Save the API key securely. It will not be shown again.',
    });
  })
);

/**
 * Update edge server
 * PUT /api/edge-servers/:id
 */
router.put(
  '/:id',
  authenticate,
  requireOperator,
  [
    param('id').isUUID(),
    body('name').optional().trim().notEmpty(),
    body('location').optional().isString(),
    body('ipAddress').optional().isIP(),
    body('port').optional().isInt({ min: 1, max: 65535 }),
    body('capabilities').optional().isObject(),
    body('status').optional().isIn(['ONLINE', 'OFFLINE', 'MAINTENANCE']),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;
    const { name, location, ipAddress, port, capabilities, status } = req.body;

    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (location !== undefined) updateData.location = location;
    if (ipAddress !== undefined) updateData.ipAddress = ipAddress;
    if (port !== undefined) updateData.port = port;
    if (capabilities !== undefined) updateData.capabilities = capabilities;
    if (status !== undefined) updateData.status = status;

    const server = await prisma.edgeServer.update({
      where: { id },
      data: updateData,
    });

    logger.info(`Edge server updated: ${id} by ${req.user?.email}`);

    res.json({
      success: true,
      data: server,
    });
  })
);

/**
 * Delete edge server
 * DELETE /api/edge-servers/:id
 */
router.delete(
  '/:id',
  authenticate,
  requireOperator,
  [param('id').isUUID()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;

    // Check if server has connected devices
    const deviceCount = await prisma.device.count({
      where: { edgeServerId: id },
    });

    if (deviceCount > 0) {
      throw new AppError(
        `Cannot delete edge server with ${deviceCount} connected devices`,
        400
      );
    }

    await prisma.edgeServer.delete({
      where: { id },
    });

    logger.info(`Edge server deleted: ${id} by ${req.user?.email}`);

    res.json({
      success: true,
      message: 'Edge server deleted successfully',
    });
  })
);

/**
 * Edge server heartbeat
 * POST /api/edge-servers/:id/heartbeat
 */
router.post(
  '/:id/heartbeat',
  authenticateApiKey,
  [
    param('id').isUUID(),
    body('metrics').optional().isObject(),
    body('deviceCount').optional().isInt({ min: 0 }),
    body('activeSessions').optional().isInt({ min: 0 }),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;
    const { metrics = {}, deviceCount, activeSessions } = req.body;

    const server = await prisma.edgeServer.update({
      where: { id },
      data: {
        status: 'ONLINE',
        lastHeartbeat: new Date(),
        metrics: {
          ...metrics,
          deviceCount,
          activeSessions,
          updatedAt: new Date().toISOString(),
        },
      },
    });

    res.json({
      success: true,
      data: {
        acknowledged: true,
        serverTime: new Date().toISOString(),
        nextHeartbeat: 30000, // 30 seconds
      },
    });
  })
);

/**
 * Get devices connected to edge server
 * GET /api/edge-servers/:id/devices
 */
router.get(
  '/:id/devices',
  authenticate,
  [
    param('id').isUUID(),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('status').optional().isIn(['PENDING', 'ACTIVE', 'INACTIVE', 'REVOKED']),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const status = req.query.status as string | undefined;

    const where: Record<string, unknown> = { edgeServerId: id };
    if (status) where.status = status;

    const [devices, total] = await Promise.all([
      prisma.device.findMany({
        where,
        select: {
          id: true,
          deviceId: true,
          name: true,
          deviceType: true,
          status: true,
          lastSeenAt: true,
          metadata: true,
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { lastSeenAt: 'desc' },
      }),
      prisma.device.count({ where }),
    ]);

    res.json({
      success: true,
      data: devices,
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
 * Get edge server statistics
 * GET /api/edge-servers/:id/stats
 */
router.get(
  '/:id/stats',
  authenticate,
  [param('id').isUUID()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;

    const server = await prisma.edgeServer.findUnique({
      where: { id },
      select: {
        id: true,
        serverId: true,
        metrics: true,
        lastHeartbeat: true,
        status: true,
      },
    });

    if (!server) {
      throw new AppError('Edge server not found', 404);
    }

    // Get device statistics
    const deviceStats = await prisma.device.groupBy({
      by: ['status'],
      where: { edgeServerId: id },
      _count: true,
    });

    // Get active sessions count
    const activeSessions = await prisma.deviceSession.count({
      where: {
        device: { edgeServerId: id },
        expiresAt: { gt: new Date() },
      },
    });

    // Get recent data count (last 24 hours)
    const recentDataCount = await prisma.sensorData.count({
      where: {
        device: { edgeServerId: id },
        timestamp: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });

    res.json({
      success: true,
      data: {
        server: {
          id: server.id,
          serverId: server.serverId,
          status: server.status,
          lastHeartbeat: server.lastHeartbeat,
        },
        devices: {
          total: deviceStats.reduce((sum: number, s: { _count: number }) => sum + s._count, 0),
          byStatus: Object.fromEntries(
            deviceStats.map((s: { status: string; _count: number }) => [s.status, s._count])
          ),
        },
        sessions: {
          active: activeSessions,
        },
        data: {
          last24h: recentDataCount,
        },
        metrics: server.metrics,
      },
    });
  })
);

/**
 * Regenerate API key for edge server
 * POST /api/edge-servers/:id/regenerate-key
 */
router.post(
  '/:id/regenerate-key',
  authenticate,
  requireOperator,
  [param('id').isUUID()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;

    // Generate new API key
    const apiKey = cryptoService.generateRandomHex(32);
    const apiKeyHash = cryptoService.hashData(apiKey);

    await prisma.edgeServer.update({
      where: { id },
      data: { apiKeyHash },
    });

    logger.info(`Edge server API key regenerated: ${id} by ${req.user?.email}`);

    res.json({
      success: true,
      data: {
        apiKey,
      },
      message: 'Save the new API key securely. It will not be shown again.',
    });
  })
);

export default router;
