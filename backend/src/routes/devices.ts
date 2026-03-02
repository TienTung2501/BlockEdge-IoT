/**
 * Device Routes
 */

import { Router, Request, Response, NextFunction } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { prisma } from '../lib/prisma';
import { authenticate, authorize } from '../middleware/auth';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { generateDeviceToken, verifyDeviceSignature } from '../services/crypto';
import { registerDeviceOnChain } from '../services/blockchain';

export const devicesRouter = Router();

// ============================================================================
// LIST DEVICES
// ============================================================================

devicesRouter.get(
  '/',
  authenticate,
  query('status').optional().isString(),
  query('type').optional().isString(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new AppError('Validation failed', 400, errors.array());
      }

      const { status, type, page = 1, limit = 20 } = req.query;
      const skip = (Number(page) - 1) * Number(limit);

      const where: any = {};
      
      // Filter by owner for non-admin users
      if (req.user?.role !== 'ADMIN') {
        where.ownerId = req.user?.id;
      }
      
      if (status) where.status = status;
      if (type) where.type = type;

      const [devices, total] = await Promise.all([
        prisma.device.findMany({
          where,
          skip,
          take: Number(limit),
          orderBy: { createdAt: 'desc' },
          include: {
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

      res.json({
        devices,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit)),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// ============================================================================
// GET DEVICE BY ID
// ============================================================================

devicesRouter.get(
  '/:id',
  authenticate,
  param('id').isUUID(),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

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
          edgeServer: true,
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

      // Check authorization
      if (req.user?.role !== 'ADMIN' && device.ownerId !== req.user?.id) {
        throw new AppError('Access denied', 403);
      }

      res.json({ device });
    } catch (error) {
      next(error);
    }
  }
);

// ============================================================================
// REGISTER NEW DEVICE
// ============================================================================

devicesRouter.post(
  '/register',
  authenticate,
  body('deviceId').isString().isLength({ min: 8, max: 64 }),
  body('name').isString().isLength({ min: 1, max: 100 }),
  body('type').isIn(['SENSOR', 'ACTUATOR', 'GATEWAY', 'CONTROLLER', 'OTHER']),
  body('publicKey').isString().isLength({ min: 64, max: 128 }),
  body('attributes').optional().isObject(),
  body('capabilities').optional().isArray(),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new AppError('Validation failed', 400, errors.array());
      }

      const { deviceId, name, type, publicKey, attributes, capabilities } = req.body;

      // Check if device already exists
      const existing = await prisma.device.findUnique({
        where: { deviceId },
      });

      if (existing) {
        throw new AppError('Device already registered', 409);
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
          ownerId: req.user?.id,
          status: 'REGISTERED',
          attributes: attributes || {},
          capabilities: capabilities || [],
          registeredAt: new Date(),
        },
      });

      // Optionally register on blockchain
      if (process.env.BLOCKCHAIN_ENABLED === 'true') {
        try {
          const txId = await registerDeviceOnChain(device);
          await prisma.device.update({
            where: { id: device.id },
            data: { blockchainTxId: txId },
          });
        } catch (error) {
          logger.warn('Blockchain registration failed:', error);
          // Continue without blockchain - can retry later
        }
      }

      // Emit WebSocket event
      const io = req.app.get('io');
      io?.emit('device:registered', { deviceId: device.deviceId, name: device.name });

      logger.info(`Device registered: ${deviceId}`);

      res.status(201).json({
        device: {
          id: device.id,
          deviceId: device.deviceId,
          deviceToken: device.deviceToken,
          status: device.status,
        },
        message: 'Device registered successfully',
      });
    } catch (error) {
      next(error);
    }
  }
);

// ============================================================================
// UPDATE DEVICE
// ============================================================================

devicesRouter.patch(
  '/:id',
  authenticate,
  param('id').isUUID(),
  body('name').optional().isString().isLength({ min: 1, max: 100 }),
  body('description').optional().isString(),
  body('attributes').optional().isObject(),
  body('capabilities').optional().isArray(),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const updates = req.body;

      const device = await prisma.device.findUnique({
        where: { id },
      });

      if (!device) {
        throw new AppError('Device not found', 404);
      }

      if (req.user?.role !== 'ADMIN' && device.ownerId !== req.user?.id) {
        throw new AppError('Access denied', 403);
      }

      const updatedDevice = await prisma.device.update({
        where: { id },
        data: {
          name: updates.name,
          description: updates.description,
          attributes: updates.attributes,
          capabilities: updates.capabilities,
        },
      });

      res.json({ device: updatedDevice });
    } catch (error) {
      next(error);
    }
  }
);

// ============================================================================
// REVOKE DEVICE
// ============================================================================

devicesRouter.post(
  '/:id/revoke',
  authenticate,
  authorize('ADMIN', 'OPERATOR'),
  param('id').isUUID(),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      const device = await prisma.device.findUnique({
        where: { id },
      });

      if (!device) {
        throw new AppError('Device not found', 404);
      }

      // Update device status
      await prisma.device.update({
        where: { id },
        data: {
          status: 'REVOKED',
          deviceToken: null,
        },
      });

      // Invalidate all sessions
      await prisma.deviceSession.deleteMany({
        where: { deviceId: id },
      });

      // Emit WebSocket event
      const io = req.app.get('io');
      io?.emit('device:revoked', { deviceId: device.deviceId });

      logger.info(`Device revoked: ${device.deviceId}`);

      res.json({ message: 'Device revoked successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// ============================================================================
// SEND COMMAND TO DEVICE
// ============================================================================

devicesRouter.post(
  '/:id/command',
  authenticate,
  param('id').isUUID(),
  body('command').isString(),
  body('parameters').optional().isObject(),
  body('expiresIn').optional().isInt({ min: 60, max: 86400 }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { command, parameters, expiresIn = 300 } = req.body;

      const device = await prisma.device.findUnique({
        where: { id },
      });

      if (!device) {
        throw new AppError('Device not found', 404);
      }

      if (device.status !== 'ACTIVE') {
        throw new AppError('Device is not active', 400);
      }

      // Create command record
      const deviceCommand = await prisma.deviceCommand.create({
        data: {
          deviceId: id,
          command,
          parameters,
          issuedBy: req.user?.id,
          expiresAt: new Date(Date.now() + expiresIn * 1000),
        },
      });

      // Emit command via WebSocket
      const io = req.app.get('io');
      io?.to(`device:${device.deviceId}`).emit('command', {
        commandId: deviceCommand.id,
        command,
        parameters,
      });

      res.status(201).json({ command: deviceCommand });
    } catch (error) {
      next(error);
    }
  }
);

// ============================================================================
// GET DEVICE SENSOR DATA
// ============================================================================

devicesRouter.get(
  '/:id/data',
  authenticate,
  param('id').isUUID(),
  query('sensorId').optional().isString(),
  query('from').optional().isISO8601(),
  query('to').optional().isISO8601(),
  query('limit').optional().isInt({ min: 1, max: 1000 }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { sensorId, from, to, limit = 100 } = req.query;

      const device = await prisma.device.findUnique({
        where: { id },
      });

      if (!device) {
        throw new AppError('Device not found', 404);
      }

      const where: any = { deviceId: id };
      if (sensorId) where.sensorId = sensorId;
      if (from || to) {
        where.receivedAt = {};
        if (from) where.receivedAt.gte = new Date(from as string);
        if (to) where.receivedAt.lte = new Date(to as string);
      }

      const data = await prisma.sensorData.findMany({
        where,
        orderBy: { receivedAt: 'desc' },
        take: Number(limit),
      });

      res.json({ data });
    } catch (error) {
      next(error);
    }
  }
);
