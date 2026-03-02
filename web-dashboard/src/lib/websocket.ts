import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '@/stores/auth';
import { useRealtimeStore } from '@/stores/realtime';
import type { RealTimeData, Device, EdgeServer, BlockchainTransaction } from '@/types';

class WebSocketManager {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  connect() {
    const token = useAuthStore.getState().accessToken;
    if (!token) {
      console.warn('No auth token, skipping WebSocket connection');
      return;
    }

    if (this.socket?.connected) {
      return;
    }

    const wsUrl = import.meta.env.VITE_WS_URL || window.location.origin;
    
    this.socket = io(wsUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: this.maxReconnectAttempts,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    this.setupEventListeners();
  }

  private setupEventListeners() {
    if (!this.socket) return;

    const { setConnected, addDeviceData, updateDeviceStatus, updateServerStatus, addAlert } =
      useRealtimeStore.getState();

    this.socket.on('connect', () => {
      console.log('WebSocket connected');
      setConnected(true);
      this.reconnectAttempts = 0;
    });

    this.socket.on('disconnect', (reason) => {
      console.log('WebSocket disconnected:', reason);
      setConnected(false);
    });

    this.socket.on('connect_error', (error) => {
      console.error('WebSocket connection error:', error);
      this.reconnectAttempts++;
      
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.error('Max reconnect attempts reached');
      }
    });

    // Device events
    this.socket.on('device:data', (data: RealTimeData) => {
      addDeviceData(data);
    });

    this.socket.on('device:status', (data: { deviceId: string; status: Device['status'] }) => {
      updateDeviceStatus(data.deviceId, data.status);
    });

    this.socket.on('device:alert', (data: { deviceId: string; alertType: string; message: string }) => {
      addAlert(data);
    });

    // Edge server events
    this.socket.on('server:status', (data: { serverId: string; status: EdgeServer['status'] }) => {
      updateServerStatus(data.serverId, data.status);
    });

    // Blockchain events
    this.socket.on('blockchain:tx', (tx: BlockchainTransaction) => {
      // Handle blockchain transaction updates
      console.log('Blockchain transaction update:', tx);
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      useRealtimeStore.getState().setConnected(false);
    }
  }

  // Subscribe to specific device data
  subscribeToDevice(deviceId: string) {
    if (this.socket?.connected) {
      this.socket.emit('subscribe:device', deviceId);
    }
  }

  unsubscribeFromDevice(deviceId: string) {
    if (this.socket?.connected) {
      this.socket.emit('unsubscribe:device', deviceId);
    }
  }

  // Send command to device
  sendDeviceCommand(deviceId: string, command: string, params: Record<string, unknown>) {
    if (this.socket?.connected) {
      this.socket.emit('device:command', { deviceId, command, params });
    }
  }

  isConnected(): boolean {
    return this.socket?.connected || false;
  }
}

export const wsManager = new WebSocketManager();

// React hook for WebSocket
import { useEffect } from 'react';

export function useWebSocket() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const connected = useRealtimeStore((state) => state.connected);

  useEffect(() => {
    if (isAuthenticated) {
      wsManager.connect();
    } else {
      wsManager.disconnect();
    }

    return () => {
      wsManager.disconnect();
    };
  }, [isAuthenticated]);

  return {
    connected,
    subscribeToDevice: wsManager.subscribeToDevice.bind(wsManager),
    unsubscribeFromDevice: wsManager.unsubscribeFromDevice.bind(wsManager),
    sendDeviceCommand: wsManager.sendDeviceCommand.bind(wsManager),
  };
}
