/**
 * Routes Index
 * 
 * Aggregates all route modules
 */

import { Router } from 'express';
import authRoutes from './auth';
import userRoutes from './users';
import deviceRoutes from './devices';
import policyRoutes from './policies';
import edgeServerRoutes from './edge-servers';
import blockchainRoutes from './blockchain';
import dataRoutes from './data';

const router = Router();

// Mount routes
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/devices', deviceRoutes);
router.use('/policies', policyRoutes);
router.use('/edge-servers', edgeServerRoutes);
router.use('/blockchain', blockchainRoutes);
router.use('/data', dataRoutes);

// Health check
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
  });
});

export default router;
