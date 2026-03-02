/**
 * Middleware Index
 * 
 * Re-exports all middleware for easy imports
 */

// Authentication & Authorization
export {
  authenticate,
  optionalAuth,
  authorize,
  requireAdmin,
  requireOperator,
  requireUser,
  authenticateDevice,
  authenticateAny,
  authenticateApiKey,
  rateLimit,
} from './auth';

// Error Handling
export {
  AppError,
  NotFoundError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  RateLimitError,
  BlockchainError,
  EdgeServerError,
  errorHandler,
  notFoundHandler,
  asyncHandler,
  setupGlobalErrorHandlers,
} from './errorHandler';
