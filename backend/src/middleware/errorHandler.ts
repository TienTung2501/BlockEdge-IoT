/**
 * Error Handler Middleware
 * 
 * Centralized error handling for the application:
 * - Custom AppError handling
 * - Prisma error handling
 * - Validation error handling
 * - Generic error handling
 * - Error logging
 */

import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { logger } from '../utils/logger';

// ============================================================================
// CUSTOM ERROR CLASS
// ============================================================================

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly code?: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode = 500,
    options?: {
      isOperational?: boolean;
      code?: string;
      details?: unknown;
    }
  ) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = options?.isOperational ?? true;
    this.code = options?.code;
    this.details = options?.details;

    Error.captureStackTrace(this, this.constructor);
  }
}

// ============================================================================
// SPECIFIC ERROR TYPES
// ============================================================================

export class NotFoundError extends AppError {
  constructor(resource: string) {
    super(`${resource} not found`, 404, { code: 'NOT_FOUND' });
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 400, { code: 'VALIDATION_ERROR', details });
  }
}

export class AuthenticationError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 401, { code: 'AUTHENTICATION_ERROR' });
  }
}

export class AuthorizationError extends AppError {
  constructor(message = 'Insufficient permissions') {
    super(message, 403, { code: 'AUTHORIZATION_ERROR' });
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, { code: 'CONFLICT_ERROR' });
  }
}

export class RateLimitError extends AppError {
  constructor(retryAfter?: number) {
    super('Too many requests', 429, {
      code: 'RATE_LIMIT_ERROR',
      details: { retryAfter },
    });
  }
}

export class BlockchainError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 502, { code: 'BLOCKCHAIN_ERROR', details });
  }
}

export class EdgeServerError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 503, { code: 'EDGE_SERVER_ERROR', details });
  }
}

// ============================================================================
// ERROR FORMATTING
// ============================================================================

interface FormattedError {
  success: false;
  error: {
    message: string;
    code?: string;
    details?: unknown;
    stack?: string;
  };
  timestamp: string;
  path?: string;
  method?: string;
}

function formatError(
  error: AppError | Error,
  req: Request,
  includeStack: boolean
): FormattedError {
  const isAppError = error instanceof AppError;

  return {
    success: false,
    error: {
      message: error.message,
      code: isAppError ? error.code : 'INTERNAL_ERROR',
      details: isAppError ? error.details : undefined,
      stack: includeStack ? error.stack : undefined,
    },
    timestamp: new Date().toISOString(),
    path: req.originalUrl,
    method: req.method,
  };
}

// ============================================================================
// PRISMA ERROR HANDLING
// ============================================================================

function handlePrismaError(error: Prisma.PrismaClientKnownRequestError): AppError {
  switch (error.code) {
    case 'P2002': {
      // Unique constraint violation
      const target = (error.meta?.target as string[])?.join(', ') || 'field';
      return new ConflictError(`Duplicate value for ${target}`);
    }
    case 'P2003': {
      // Foreign key constraint violation
      return new ValidationError('Related record not found');
    }
    case 'P2025': {
      // Record not found
      return new NotFoundError('Record');
    }
    case 'P2014': {
      // Required relation violation
      return new ValidationError('Required relation not provided');
    }
    case 'P2016': {
      // Query interpretation error
      return new ValidationError('Invalid query');
    }
    default:
      logger.error('Unhandled Prisma error', { code: error.code, meta: error.meta });
      return new AppError('Database error', 500, { code: 'DATABASE_ERROR' });
  }
}

// ============================================================================
// VALIDATION ERROR HANDLING (for express-validator or zod)
// ============================================================================

interface ZodIssue {
  path: (string | number)[];
  message: string;
}

function isZodError(error: unknown): error is { issues: ZodIssue[] } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'issues' in error &&
    Array.isArray((error as { issues: unknown }).issues)
  );
}

function handleZodError(error: { issues: ZodIssue[] }): AppError {
  const details = error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));

  return new ValidationError('Validation failed', details);
}

// ============================================================================
// MAIN ERROR HANDLER
// ============================================================================

export function errorHandler(
  error: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const isDevelopment = process.env.NODE_ENV === 'development';
  
  // Already handled error
  if (res.headersSent) {
    return;
  }

  let appError: AppError;

  // Handle different error types
  if (error instanceof AppError) {
    appError = error;
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    appError = handlePrismaError(error);
  } else if (error instanceof Prisma.PrismaClientValidationError) {
    appError = new ValidationError('Invalid data format');
  } else if (isZodError(error)) {
    appError = handleZodError(error);
  } else if (error.name === 'SyntaxError' && 'body' in error) {
    appError = new ValidationError('Invalid JSON payload');
  } else {
    appError = new AppError(
      isDevelopment ? error.message : 'Internal server error',
      500,
      { isOperational: false }
    );
  }

  // Log error
  const logData = {
    statusCode: appError.statusCode,
    path: req.originalUrl,
    method: req.method,
    userId: req.user?.id,
    deviceId: req.device?.deviceId,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    error: {
      message: appError.message,
      code: appError.code,
      stack: error.stack,
    },
  };

  if (appError.statusCode >= 500) {
    logger.error('Server error', logData);
  } else if (appError.statusCode >= 400) {
    logger.warn('Client error', logData);
  }

  // Send response
  const formattedError = formatError(appError, req, isDevelopment);
  res.status(appError.statusCode).json(formattedError);
}

// ============================================================================
// 404 HANDLER
// ============================================================================

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    error: {
      message: `Route ${req.method} ${req.originalUrl} not found`,
      code: 'NOT_FOUND',
    },
    timestamp: new Date().toISOString(),
  });
}

// ============================================================================
// ASYNC HANDLER WRAPPER
// ============================================================================

type AsyncRequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<void> | void;

export function asyncHandler(fn: AsyncRequestHandler) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// ============================================================================
// UNCAUGHT EXCEPTION HANDLERS
// ============================================================================

export function setupGlobalErrorHandlers(): void {
  // Handle uncaught exceptions
  process.on('uncaughtException', (error: Error) => {
    logger.error('Uncaught Exception', {
      error: error.message,
      stack: error.stack,
    });

    // Give time to log the error
    setTimeout(() => {
      process.exit(1);
    }, 1000);
  });

  // Handle unhandled promise rejections
  process.on('unhandledRejection', (reason: unknown) => {
    logger.error('Unhandled Rejection', {
      reason: reason instanceof Error ? reason.message : String(reason),
      stack: reason instanceof Error ? reason.stack : undefined,
    });
  });

  // Handle SIGTERM
  process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down gracefully');
    // Close server and database connections here
    process.exit(0);
  });

  // Handle SIGINT
  process.on('SIGINT', () => {
    logger.info('SIGINT received, shutting down gracefully');
    process.exit(0);
  });
}
