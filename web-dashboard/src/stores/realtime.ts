import { create } from 'zustand';
import type { RealTimeData, Device, EdgeServer } from '@/types';

interface DeviceWithRealTime extends Partial<Device> {
  latestData?: RealTimeData[];
}

interface RealtimeState {
  // Connection status
  connected: boolean;
  
  // Device data streams
  deviceData: Record<string, RealTimeData[]>;
  
  // Device statuses
  deviceStatuses: Record<string, Device['status']>;
  
  // Edge server statuses
  serverStatuses: Record<string, EdgeServer['status']>;
  
  // Alerts
  alerts: Array<{
    id: string;
    deviceId: string;
    alertType: string;
    message: string;
    timestamp: string;
    read: boolean;
  }>;
  
  // Actions
  setConnected: (connected: boolean) => void;
  addDeviceData: (data: RealTimeData) => void;
  updateDeviceStatus: (deviceId: string, status: Device['status']) => void;
  updateServerStatus: (serverId: string, status: EdgeServer['status']) => void;
  addAlert: (alert: {
    deviceId: string;
    alertType: string;
    message: string;
  }) => void;
  markAlertRead: (alertId: string) => void;
  clearAlerts: () => void;
  getDeviceWithLatestData: (deviceId: string) => DeviceWithRealTime;
}

const MAX_DATA_POINTS = 100;

export const useRealtimeStore = create<RealtimeState>((set, get) => ({
  connected: false,
  deviceData: {},
  deviceStatuses: {},
  serverStatuses: {},
  alerts: [],

  setConnected: (connected: boolean) => set({ connected }),

  addDeviceData: (data: RealTimeData) => set((state) => {
    const deviceId = data.deviceId;
    const existingData = state.deviceData[deviceId] || [];
    
    // Keep only last MAX_DATA_POINTS
    const newData = [...existingData, data].slice(-MAX_DATA_POINTS);
    
    return {
      deviceData: {
        ...state.deviceData,
        [deviceId]: newData,
      },
    };
  }),

  updateDeviceStatus: (deviceId: string, status: Device['status']) => set((state) => ({
    deviceStatuses: {
      ...state.deviceStatuses,
      [deviceId]: status,
    },
  })),

  updateServerStatus: (serverId: string, status: EdgeServer['status']) => set((state) => ({
    serverStatuses: {
      ...state.serverStatuses,
      [serverId]: status,
    },
  })),

  addAlert: (alert) => set((state) => ({
    alerts: [
      {
        id: `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        ...alert,
        timestamp: new Date().toISOString(),
        read: false,
      },
      ...state.alerts,
    ].slice(0, 100), // Keep last 100 alerts
  })),

  markAlertRead: (alertId: string) => set((state) => ({
    alerts: state.alerts.map((alert) =>
      alert.id === alertId ? { ...alert, read: true } : alert
    ),
  })),

  clearAlerts: () => set({ alerts: [] }),

  getDeviceWithLatestData: (deviceId: string) => {
    const state = get();
    return {
      status: state.deviceStatuses[deviceId],
      latestData: state.deviceData[deviceId],
    };
  },
}));
