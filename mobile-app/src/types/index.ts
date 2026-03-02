// Device Types
export interface Device {
  id: string;
  deviceId: string;
  name: string;
  type: DeviceType;
  status: DeviceStatus;
  edgeServerId: string;
  publicKey: string;
  metadata: Record<string, unknown>;
  lastSeenAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type DeviceType = 'SENSOR' | 'ACTUATOR' | 'GATEWAY' | 'EDGE';
export type DeviceStatus = 'REGISTERED' | 'ACTIVE' | 'INACTIVE' | 'REVOKED';

// Sensor Data
export interface SensorData {
  id: string;
  deviceId: string;
  dataType: string;
  value: number;
  unit: string | null;
  timestamp: string;
}

// Real-time Data
export interface RealTimeData {
  deviceId: string;
  dataType: string;
  value: number;
  unit: string;
  timestamp: string;
}

// Edge Server
export interface EdgeServer {
  id: string;
  serverId: string;
  name: string;
  endpoint: string;
  location: string | null;
  status: 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE';
  createdAt: string;
}

// User
export interface User {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'OPERATOR' | 'VIEWER';
}

// Alert
export interface Alert {
  id: string;
  deviceId: string;
  alertType: 'warning' | 'error' | 'info';
  message: string;
  timestamp: string;
  read: boolean;
}

// API Response
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
