import { create } from 'zustand';
import type { RealTimeData, Alert } from '@/types';

interface RealtimeState {
  connected: boolean;
  deviceData: Record<string, RealTimeData[]>;
  alerts: Alert[];

  setConnected: (connected: boolean) => void;
  addDeviceData: (data: RealTimeData) => void;
  addAlert: (alert: Omit<Alert, 'id' | 'timestamp' | 'read'>) => void;
  markAlertRead: (alertId: string) => void;
  clearAlerts: () => void;
}

const MAX_DATA_POINTS = 50;

export const useRealtimeStore = create<RealtimeState>((set) => ({
  connected: false,
  deviceData: {},
  alerts: [],

  setConnected: (connected: boolean) => set({ connected }),

  addDeviceData: (data: RealTimeData) =>
    set((state) => {
      const deviceId = data.deviceId;
      const existingData = state.deviceData[deviceId] || [];
      const newData = [...existingData, data].slice(-MAX_DATA_POINTS);

      return {
        deviceData: {
          ...state.deviceData,
          [deviceId]: newData,
        },
      };
    }),

  addAlert: (alert) =>
    set((state) => ({
      alerts: [
        {
          id: `alert-${Date.now()}`,
          ...alert,
          timestamp: new Date().toISOString(),
          read: false,
        },
        ...state.alerts,
      ].slice(0, 50),
    })),

  markAlertRead: (alertId: string) =>
    set((state) => ({
      alerts: state.alerts.map((alert) =>
        alert.id === alertId ? { ...alert, read: true } : alert
      ),
    })),

  clearAlerts: () => set({ alerts: [] }),
}));
