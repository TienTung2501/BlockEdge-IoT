/**
 * WebSocket Handler
 */

import { Server as SocketIOServer, Socket } from 'socket.io';
import { verifyToken } from './services/auth';
import { prisma } from './lib/prisma';
import { logger } from './utils/logger';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  deviceId?: string;
  isDevice?: boolean;
}

export function setupWebSocket(io: SocketIOServer) {
  // Authentication middleware
  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];
      const deviceToken = socket.handshake.auth.deviceToken;
      
      if (deviceToken) {
        // Device authentication
        const device = await prisma.device.findUnique({
          where: { deviceToken },
        });
        
        if (!device || device.status === 'REVOKED') {
          return next(new Error('Invalid device token'));
        }
        
        socket.deviceId = device.deviceId;
        socket.isDevice = true;
        
        // Update device status
        await prisma.device.update({
          where: { id: device.id },
          data: {
            status: 'ACTIVE',
            lastSeenAt: new Date(),
            lastIpAddress: socket.handshake.address,
          },
        });
        
      } else if (token) {
        // User authentication
        const payload = verifyToken(token);
        socket.userId = payload.userId;
        socket.isDevice = false;
      } else {
        return next(new Error('Authentication required'));
      }
      
      next();
    } catch (error) {
      next(new Error('Authentication failed'));
    }
  });
  
  io.on('connection', (socket: AuthenticatedSocket) => {
    if (socket.isDevice) {
      handleDeviceConnection(io, socket);
    } else {
      handleUserConnection(io, socket);
    }
  });
  
  logger.info('WebSocket server initialized');
}

function handleDeviceConnection(io: SocketIOServer, socket: AuthenticatedSocket) {
  const deviceId = socket.deviceId!;
  
  logger.info(`Device connected: ${deviceId}`);
  
  // Join device room
  socket.join(`device:${deviceId}`);
  
  // Notify users
  io.emit('device:online', { deviceId });
  
  // Handle sensor data
  socket.on('sensor:data', async (data) => {
    try {
      const device = await prisma.device.findUnique({
        where: { deviceId },
      });
      
      if (!device) return;
      
      // Store sensor data
      const sensorData = await prisma.sensorData.createMany({
        data: data.sensors.map((s: any) => ({
          deviceId: device.id,
          sensorId: s.id,
          value: s.value,
          unit: s.unit,
          quality: s.quality || 100,
          deviceTimestamp: new Date(s.ts),
        })),
      });
      
      // Broadcast to subscribed users
      io.to(`device:${deviceId}:data`).emit('sensor:update', {
        deviceId,
        sensors: data.sensors,
        timestamp: new Date().toISOString(),
      });
      
    } catch (error) {
      logger.error('Error processing sensor data:', error);
    }
  });
  
  // Handle heartbeat
  socket.on('heartbeat', async (data) => {
    try {
      await prisma.device.update({
        where: { deviceId },
        data: {
          lastSeenAt: new Date(),
        },
      });
      
      io.to(`device:${deviceId}:data`).emit('device:heartbeat', {
        deviceId,
        ...data,
      });
    } catch (error) {
      logger.error('Error processing heartbeat:', error);
    }
  });
  
  // Handle command response
  socket.on('command:response', async (data) => {
    try {
      await prisma.deviceCommand.update({
        where: { id: data.commandId },
        data: {
          status: data.success ? 'EXECUTED' : 'FAILED',
          executedAt: new Date(),
          result: data.result,
          errorMessage: data.error,
        },
      });
      
      io.emit('command:completed', {
        deviceId,
        commandId: data.commandId,
        success: data.success,
      });
    } catch (error) {
      logger.error('Error processing command response:', error);
    }
  });
  
  socket.on('disconnect', async () => {
    logger.info(`Device disconnected: ${deviceId}`);
    
    try {
      await prisma.device.update({
        where: { deviceId },
        data: {
          status: 'INACTIVE',
          lastSeenAt: new Date(),
        },
      });
    } catch (error) {
      logger.error('Error updating device status:', error);
    }
    
    io.emit('device:offline', { deviceId });
  });
}

function handleUserConnection(io: SocketIOServer, socket: AuthenticatedSocket) {
  const userId = socket.userId!;
  
  logger.info(`User connected: ${userId}`);
  
  // Join user room
  socket.join(`user:${userId}`);
  
  // Subscribe to device data
  socket.on('subscribe:device', (deviceId: string) => {
    socket.join(`device:${deviceId}:data`);
    logger.debug(`User ${userId} subscribed to device ${deviceId}`);
  });
  
  // Unsubscribe from device data
  socket.on('unsubscribe:device', (deviceId: string) => {
    socket.leave(`device:${deviceId}:data`);
  });
  
  socket.on('disconnect', () => {
    logger.info(`User disconnected: ${userId}`);
  });
}
