// Device Types
export interface Device {
  id: string;
  deviceId: string;
  name: string;
  type: DeviceType;
  status: DeviceStatus;
  edgeServerId: string;
  edgeServer?: EdgeServer;
  publicKey: string;
  metadata: Record<string, unknown>;
  lastSeenAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type DeviceType = 'SENSOR' | 'ACTUATOR' | 'GATEWAY' | 'EDGE';
export type DeviceStatus = 'REGISTERED' | 'ACTIVE' | 'INACTIVE' | 'REVOKED';

export interface DeviceSession {
  id: string;
  deviceId: string;
  sessionKey: string;
  expiresAt: string;
  isActive: boolean;
  createdAt: string;
}

// Edge Server Types
export interface EdgeServer {
  id: string;
  serverId: string;
  name: string;
  endpoint: string;
  location: string | null;
  status: ServerStatus;
  publicKey: string;
  createdAt: string;
  updatedAt: string;
  devices?: Device[];
  _count?: {
    devices: number;
  };
}

export type ServerStatus = 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE';

// Sensor Data Types
export interface SensorData {
  id: string;
  deviceId: string;
  device?: Device;
  dataType: string;
  value: number;
  unit: string | null;
  timestamp: string;
  encrypted: boolean;
  signature: string | null;
}

// Device Command Types
export interface DeviceCommand {
  id: string;
  deviceId: string;
  device?: Device;
  command: string;
  params: Record<string, unknown>;
  status: CommandStatus;
  issuedBy: string;
  executedAt: string | null;
  result: Record<string, unknown> | null;
  createdAt: string;
}

export type CommandStatus = 'PENDING' | 'EXECUTED' | 'FAILED' | 'EXPIRED';

// Access Policy Types
export interface AccessPolicy {
  id: string;
  name: string;
  description: string | null;
  subjectAttributes: Record<string, unknown>;
  objectAttributes: Record<string, unknown>;
  contextConditions: Record<string, unknown>;
  actions: string[];
  effect: PolicyEffect;
  priority: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PolicyEffect = 'PERMIT' | 'DENY';

// User Types
export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export type UserRole = 'ADMIN' | 'OPERATOR' | 'VIEWER';

// Audit Log Types
export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  userId: string | null;
  user?: User;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
}

// Blockchain Types
export interface BlockchainTransaction {
  id: string;
  txHash: string;
  type: TransactionType;
  entityId: string | null;
  status: TxStatus;
  blockNumber: number | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export type TransactionType =
  | 'REGISTER_IDENTITY'
  | 'REVOKE_IDENTITY'
  | 'STORE_SESSION_KEY'
  | 'REGISTER_POLICY';

export type TxStatus = 'PENDING' | 'CONFIRMED' | 'FAILED';

// Dashboard Stats
export interface DashboardStats {
  totalDevices: number;
  activeDevices: number;
  totalEdgeServers: number;
  activeEdgeServers: number;
  totalPolicies: number;
  recentTransactions: number;
  dataPointsToday: number;
  alertsCount: number;
}

// Real-time Data
export interface RealTimeData {
  deviceId: string;
  dataType: string;
  value: number;
  unit: string;
  timestamp: string;
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Form Types
export interface CreateDeviceForm {
  deviceId: string;
  name: string;
  type: DeviceType;
  edgeServerId: string;
  publicKey: string;
  metadata?: Record<string, unknown>;
}

export interface CreatePolicyForm {
  name: string;
  description?: string;
  subjectAttributes: Record<string, unknown>;
  objectAttributes: Record<string, unknown>;
  contextConditions?: Record<string, unknown>;
  actions: string[];
  effect: PolicyEffect;
  priority: number;
}

// WebSocket Events
export interface WebSocketEvents {
  'device:status': { deviceId: string; status: DeviceStatus };
  'device:data': RealTimeData;
  'device:alert': { deviceId: string; alertType: string; message: string };
  'server:status': { serverId: string; status: ServerStatus };
  'blockchain:tx': BlockchainTransaction;
}
