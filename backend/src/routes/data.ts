/**
 * Sensor Data Routes
 * 
 * Endpoints:
 * - GET /api/data - List sensor data
 * - GET /api/data/:id - Get data by ID
 * - POST /api/data - Submit sensor data
 * - GET /api/data/device/:deviceId - Get data for device
 * - GET /api/data/aggregate - Get aggregated data
 * - DELETE /api/data/:id - Delete data point
 * - DELETE /api/data/device/:deviceId - Delete all data for device
 */

import { Router, Request, Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { prisma } from '../lib/prisma';
import {
  authenticate,
  authenticateDevice,
  authenticateAny,
  requireOperator,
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
 * List sensor data
 * GET /api/data
 */
router.get(
  '/',
  authenticate,
  [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 1000 }),
    query('deviceId').optional().isString(),
    query('sensorType').optional().isString(),
    query('startTime').optional().isISO8601(),
    query('endTime').optional().isISO8601(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 100;
    const deviceId = req.query.deviceId as string | undefined;
    const sensorType = req.query.sensorType as string | undefined;
    const startTime = req.query.startTime
      ? new Date(req.query.startTime as string)
      : undefined;
    const endTime = req.query.endTime
      ? new Date(req.query.endTime as string)
      : undefined;

    const where: Record<string, unknown> = {};

    if (deviceId) {
      const device = await prisma.device.findUnique({
        where: { deviceId },
        select: { id: true },
      });
      if (device) {
        where.deviceId = device.id;
      }
    }

    if (sensorType) {
      where.sensorType = sensorType;
    }

    if (startTime || endTime) {
      where.timestamp = {};
      if (startTime) (where.timestamp as Record<string, unknown>).gte = startTime;
      if (endTime) (where.timestamp as Record<string, unknown>).lte = endTime;
    }

    const [data, total] = await Promise.all([
      prisma.sensorData.findMany({
        where,
        include: {
          device: {
            select: {
              deviceId: true,
              name: true,
            },
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { timestamp: 'desc' },
      }),
      prisma.sensorData.count({ where }),
    ]);

    res.json({
      success: true,
      data,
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
 * Get data by ID
 * GET /api/data/:id
 */
router.get(
  '/:id',
  authenticate,
  [param('id').isUUID()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;

    const data = await prisma.sensorData.findUnique({
      where: { id },
      include: {
        device: {
          select: {
            deviceId: true,
            name: true,
            deviceType: true,
          },
        },
      },
    });

    if (!data) {
      throw new AppError('Data not found', 404);
    }

    res.json({
      success: true,
      data,
    });
  })
);

/**
 * Submit sensor data (from device)
 * POST /api/data
 */
router.post(
  '/',
  authenticateDevice,
  [
    body('sensorType').notEmpty(),
    body('value').isNumeric(),
    body('unit').optional().isString(),
    body('timestamp').optional().isISO8601(),
    body('metadata').optional().isObject(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { sensorType, value, unit, timestamp, metadata = {} } = req.body;

    const data = await prisma.sensorData.create({
      data: {
        deviceId: req.device!.id,
        sensorType,
        value: parseFloat(value),
        unit: unit || '',
        timestamp: timestamp ? new Date(timestamp) : new Date(),
        metadata,
      },
    });

    // Update device last seen
    await prisma.device.update({
      where: { id: req.device!.id },
      data: { lastSeenAt: new Date() },
    });

    res.status(201).json({
      success: true,
      data,
    });
  })
);

/**
 * Submit batch sensor data (from device)
 * POST /api/data/batch
 */
router.post(
  '/batch',
  authenticateDevice,
  [body('readings').isArray({ min: 1, max: 100 })],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { readings } = req.body;

    const data = await prisma.sensorData.createMany({
      data: readings.map((reading: any) => ({
        deviceId: req.device!.id,
        sensorType: reading.sensorType,
        value: parseFloat(reading.value),
        unit: reading.unit || '',
        timestamp: reading.timestamp ? new Date(reading.timestamp) : new Date(),
        metadata: reading.metadata || {},
      })),
    });

    // Update device last seen
    await prisma.device.update({
      where: { id: req.device!.id },
      data: { lastSeenAt: new Date() },
    });

    res.status(201).json({
      success: true,
      data: {
        created: data.count,
      },
    });
  })
);

/**
 * Get data for specific device
 * GET /api/data/device/:deviceId
 */
router.get(
  '/device/:deviceId',
  authenticate,
  [
    param('deviceId').notEmpty(),
    query('limit').optional().isInt({ min: 1, max: 1000 }),
    query('sensorType').optional().isString(),
    query('startTime').optional().isISO8601(),
    query('endTime').optional().isISO8601(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { deviceId } = req.params;
    const limit = parseInt(req.query.limit as string) || 100;
    const sensorType = req.query.sensorType as string | undefined;
    const startTime = req.query.startTime
      ? new Date(req.query.startTime as string)
      : undefined;
    const endTime = req.query.endTime
      ? new Date(req.query.endTime as string)
      : undefined;

    const device = await prisma.device.findUnique({
      where: { deviceId },
      select: { id: true },
    });

    if (!device) {
      throw new AppError('Device not found', 404);
    }

    const where: Record<string, unknown> = { deviceId: device.id };

    if (sensorType) {
      where.sensorType = sensorType;
    }

    if (startTime || endTime) {
      where.timestamp = {};
      if (startTime) (where.timestamp as Record<string, unknown>).gte = startTime;
      if (endTime) (where.timestamp as Record<string, unknown>).lte = endTime;
    }

    const data = await prisma.sensorData.findMany({
      where,
      take: limit,
      orderBy: { timestamp: 'desc' },
    });

    res.json({
      success: true,
      data,
    });
  })
);

/**
 * Get aggregated data
 * GET /api/data/aggregate
 */
router.get(
  '/aggregate',
  authenticate,
  [
    query('deviceId').optional().isString(),
    query('sensorType').notEmpty(),
    query('interval').isIn(['minute', 'hour', 'day', 'week', 'month']),
    query('startTime').isISO8601(),
    query('endTime').isISO8601(),
    query('aggregation').optional().isIn(['avg', 'min', 'max', 'sum', 'count']),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const deviceId = req.query.deviceId as string | undefined;
    const sensorType = req.query.sensorType as string;
    const interval = req.query.interval as string;
    const startTime = new Date(req.query.startTime as string);
    const endTime = new Date(req.query.endTime as string);
    const aggregation = (req.query.aggregation as string) || 'avg';

    // Build the query using Prisma's raw query for complex aggregations
    const intervalMap: Record<string, string> = {
      minute: 'minute',
      hour: 'hour',
      day: 'day',
      week: 'week',
      month: 'month',
    };

    const deviceFilter = deviceId
      ? `AND d."deviceId" = '${deviceId}'`
      : '';

    const result = await prisma.$queryRawUnsafe(`
      SELECT 
        date_trunc('${intervalMap[interval]}', sd.timestamp) as time_bucket,
        ${aggregation}(sd.value) as value,
        count(*)::int as count
      FROM "SensorData" sd
      JOIN "Device" d ON sd."deviceId" = d.id
      WHERE sd."sensorType" = $1
        AND sd.timestamp >= $2
        AND sd.timestamp <= $3
        ${deviceFilter}
      GROUP BY time_bucket
      ORDER BY time_bucket ASC
    `, sensorType, startTime, endTime);

    res.json({
      success: true,
      data: {
        sensorType,
        interval,
        aggregation,
        startTime,
        endTime,
        points: result,
      },
    });
  })
);

/**
 * Delete data point
 * DELETE /api/data/:id
 */
router.delete(
  '/:id',
  authenticate,
  requireOperator,
  [param('id').isUUID()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { id } = req.params;

    await prisma.sensorData.delete({
      where: { id },
    });

    logger.info(`Data deleted: ${id} by ${req.user?.email}`);

    res.json({
      success: true,
      message: 'Data deleted successfully',
    });
  })
);

/**
 * Delete all data for device
 * DELETE /api/data/device/:deviceId
 */
router.delete(
  '/device/:deviceId',
  authenticate,
  requireOperator,
  [
    param('deviceId').notEmpty(),
    query('before').optional().isISO8601(),
  ],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { deviceId } = req.params;
    const before = req.query.before
      ? new Date(req.query.before as string)
      : undefined;

    const device = await prisma.device.findUnique({
      where: { deviceId },
      select: { id: true },
    });

    if (!device) {
      throw new AppError('Device not found', 404);
    }

    const where: Record<string, unknown> = { deviceId: device.id };
    if (before) {
      where.timestamp = { lt: before };
    }

    const result = await prisma.sensorData.deleteMany({ where });

    logger.info(`Data deleted for device ${deviceId}: ${result.count} records by ${req.user?.email}`);

    res.json({
      success: true,
      data: {
        deleted: result.count,
      },
    });
  })
);

/**
 * Get latest reading for each sensor type
 * GET /api/data/device/:deviceId/latest
 */
router.get(
  '/device/:deviceId/latest',
  authenticate,
  [param('deviceId').notEmpty()],
  asyncHandler(async (req: Request, res: Response) => {
    handleValidationErrors(req);

    const { deviceId } = req.params;

    const device = await prisma.device.findUnique({
      where: { deviceId },
      select: { id: true },
    });

    if (!device) {
      throw new AppError('Device not found', 404);
    }

    // Get distinct sensor types for the device
    const sensorTypes = await prisma.sensorData.findMany({
      where: { deviceId: device.id },
      distinct: ['sensorType'],
      select: { sensorType: true },
    });

    // Get latest reading for each sensor type
    const latestReadings = await Promise.all(
      sensorTypes.map(async ({ sensorType }: { sensorType: string }) => {
        const latest = await prisma.sensorData.findFirst({
          where: {
            deviceId: device.id,
            sensorType,
          },
          orderBy: { timestamp: 'desc' },
        });
        return latest;
      })
    );

    res.json({
      success: true,
      data: latestReadings.filter(Boolean),
    });
  })
);

export default router;
