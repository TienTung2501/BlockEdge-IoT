/**
 * Authentication Middleware
 * 
 * Handles:
 * - JWT token verification
 * - User authentication
 * - Role-based authorization
 * - Device authentication
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key';

// ============================================================================
// TYPE EXTENSIONS
// ============================================================================

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
      };
      device?: {
        id: string;
        deviceId: string;
        sessionId: string;
      };
    }
  }
}

// ============================================================================
// USER AUTHENTICATION
// ============================================================================

/**
 * Authenticate user via JWT token
 */
export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      throw new AppError('No authorization header', 401);
    }

    const [type, token] = authHeader.split(' ');

    if (type !== 'Bearer' || !token) {
      throw new AppError('Invalid authorization format', 401);
    }

    // Verify JWT
    const payload = jwt.verify(token, JWT_SECRET) as {
      userId: string;
      email: string;
      role: string;
    };

    // Check if user still exists and is active
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        role: true,
        isActive: true,
      },
    });

    if (!user) {
      throw new AppError('User not found', 401);
    }

    if (!user.isActive) {
      throw new AppError('Account is disabled', 403);
    }

    // Attach user to request
    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      next(new AppError('Invalid token', 401));
    } else if (error instanceof jwt.TokenExpiredError) {
      next(new AppError('Token expired', 401));
    } else {
      next(error);
    }
  }
}

/**
 * Optional authentication - doesn't fail if no token
 */
export async function optionalAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return next();
    }

    const [type, token] = authHeader.split(' ');

    if (type !== 'Bearer' || !token) {
      return next();
    }

    const payload = jwt.verify(token, JWT_SECRET) as {
      userId: string;
      email: string;
      role: string;
    };

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        role: true,
        isActive: true,
      },
    });

    if (user && user.isActive) {
      req.user = {
        id: user.id,
        email: user.email,
        role: user.role,
      };
    }

    next();
  } catch {
    // Silently fail for optional auth
    next();
  }
}

// ============================================================================
// AUTHORIZATION
// ============================================================================

/**
 * Authorize based on roles
 */
export function authorize(...allowedRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }

    if (!allowedRoles.includes(req.user.role)) {
      logger.warn(`Authorization denied for ${req.user.email}: required ${allowedRoles}, has ${req.user.role}`);
      return next(new AppError('Insufficient permissions', 403));
    }

    next();
  };
}

/**
 * Require admin role
 */
export const requireAdmin = authorize('ADMIN');

/**
 * Require operator role or above
 */
export const requireOperator = authorize('ADMIN', 'OPERATOR');

/**
 * Require user role or above (all authenticated users)
 */
export const requireUser = authorize('ADMIN', 'OPERATOR', 'USER', 'VIEWER');

// ============================================================================
// DEVICE AUTHENTICATION
// ============================================================================

/**
 * Authenticate device via session ID
 */
export async function authenticateDevice(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const sessionId = req.headers['x-session-id'] as string;
    const deviceId = req.headers['x-device-id'] as string;

    if (!sessionId || !deviceId) {
      throw new AppError('Device authentication required', 401);
    }

    // Find session
    const session = await prisma.deviceSession.findUnique({
      where: { sessionId },
      include: {
        device: {
          select: {
            id: true,
            deviceId: true,
            status: true,
          },
        },
      },
    });

    if (!session) {
      throw new AppError('Invalid session', 401);
    }

    // Check device ID matches
    if (session.device.deviceId !== deviceId) {
      throw new AppError('Device ID mismatch', 401);
    }

    // Check session expiry
    if (new Date() > session.expiresAt) {
      throw new AppError('Session expired', 401);
    }

    // Check device status
    if (session.device.status !== 'ACTIVE') {
      throw new AppError('Device not active', 403);
    }

    // Update last activity
    await prisma.deviceSession.update({
      where: { sessionId },
      data: { lastActivityAt: new Date() },
    });

    // Attach device to request
    req.device = {
      id: session.device.id,
      deviceId: session.device.deviceId,
      sessionId,
    };

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Authenticate either user or device
 */
export async function authenticateAny(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  // Try user auth first
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authenticate(req, res, next);
  }

  // Try device auth
  const sessionId = req.headers['x-session-id'];
  if (sessionId) {
    return authenticateDevice(req, res, next);
  }

  next(new AppError('Authentication required', 401));
}

// ============================================================================
// API KEY AUTHENTICATION
// ============================================================================

/**
 * Authenticate via API key
 */
export async function authenticateApiKey(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const apiKey = req.headers['x-api-key'] as string;

    if (!apiKey) {
      throw new AppError('API key required', 401);
    }

    // In production: Look up API key in database
    // For now, check against environment variable
    const validApiKey = process.env.API_KEY;
    
    if (!validApiKey || apiKey !== validApiKey) {
      throw new AppError('Invalid API key', 401);
    }

    next();
  } catch (error) {
    next(error);
  }
}

// ============================================================================
// RATE LIMITING (Basic implementation)
// ============================================================================

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(options: {
  windowMs: number;
  max: number;
  keyGenerator?: (req: Request) => string;
}) {
  const { windowMs, max, keyGenerator = (req) => req.ip || 'unknown' } = options;

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = keyGenerator(req);
    const now = Date.now();

    let record = rateLimitStore.get(key);

    if (!record || now > record.resetAt) {
      record = { count: 0, resetAt: now + windowMs };
      rateLimitStore.set(key, record);
    }

    record.count++;

    // Set headers
    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, max - record.count));
    res.setHeader('X-RateLimit-Reset', Math.ceil(record.resetAt / 1000));

    if (record.count > max) {
      res.status(429).json({
        error: 'Too many requests',
        retryAfter: Math.ceil((record.resetAt - now) / 1000),
      });
      return;
    }

    next();
  };
}

// Cleanup rate limit store periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of rateLimitStore.entries()) {
    if (now > record.resetAt) {
      rateLimitStore.delete(key);
    }
  }
}, 60000); // Every minute
