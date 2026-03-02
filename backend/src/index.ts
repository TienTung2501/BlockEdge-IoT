/**
 * IoT Edge Backend Server - Entry Point
 */

import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import dotenv from 'dotenv';

import { logger } from './utils/logger';
import { errorHandler, notFoundHandler, setupGlobalErrorHandlers } from './middleware';
import authRouter from './routes/auth';
import devicesRouter from './routes/devices';
import usersRouter from './routes/users';
import edgeServersRouter from './routes/edge-servers';
import policiesRouter from './routes/policies';
import dataRouter from './routes/data';
import blockchainRouter from './routes/blockchain';
import { setupWebSocket } from './websocket';
import { prisma } from './lib/prisma';

// Load environment variables
dotenv.config();

// Setup global error handlers
setupGlobalErrorHandlers();

const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

async function main() {
  // Create Express app
  const app: Express = express();
  const httpServer = createServer(app);
  
  // Setup Socket.IO
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN || '*',
      methods: ['GET', 'POST'],
    },
  });
  
  // Make io accessible to routes
  app.set('io', io);
  
  // ============================================================================
  // MIDDLEWARE
  // ============================================================================
  
  // Security headers
  app.use(helmet());
  
  // CORS
  app.use(cors({
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }));
  
  // Compression
  app.use(compression());
  
  // Body parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  
  // Logging
  app.use(morgan('combined', {
    stream: {
      write: (message: string) => logger.info(message.trim()),
    },
  }));
  
  // ============================================================================
  // ROUTES
  // ============================================================================
  
  // Health check
  app.get('/health', (req: Request, res: Response) => {
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
    });
  });
  
  // API routes
  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/devices', devicesRouter);
  app.use('/api/edge-servers', edgeServersRouter);
  app.use('/api/policies', policiesRouter);
  app.use('/api/data', dataRouter);
  app.use('/api/blockchain', blockchainRouter);
  
  // 404 handler
  app.use(notFoundHandler);
  
  // Error handler
  app.use(errorHandler);
  
  // ============================================================================
  // WEBSOCKET
  // ============================================================================
  
  setupWebSocket(io);
  
  // ============================================================================
  // START SERVER
  // ============================================================================
  
  // Verify database connection
  try {
    await prisma.$connect();
    logger.info('✓ Database connected');
  } catch (error) {
    logger.error('✗ Database connection failed:', error);
    process.exit(1);
  }
  
  httpServer.listen(PORT, () => {
    logger.info('╔════════════════════════════════════════════════════════════╗');
    logger.info('║          IoT Edge Backend Server v1.0.0                     ║');
    logger.info('╚════════════════════════════════════════════════════════════╝');
    logger.info(`Environment: ${NODE_ENV}`);
    logger.info(`Server listening on port ${PORT}`);
    logger.info(`Health check: http://localhost:${PORT}/health`);
  });
  
  // Graceful shutdown
  const shutdown = async () => {
    logger.info('Shutting down...');
    
    httpServer.close(() => {
      logger.info('HTTP server closed');
    });
    
    await prisma.$disconnect();
    logger.info('Database disconnected');
    
    process.exit(0);
  };
  
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((error) => {
  logger.error('Fatal error:', error);
  process.exit(1);
});
