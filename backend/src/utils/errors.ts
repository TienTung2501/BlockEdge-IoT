/**
 * Error Classes
 * 
 * Re-exports from middleware for backward compatibility
 * and standalone usage
 */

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
} from '../middleware/errorHandler';
