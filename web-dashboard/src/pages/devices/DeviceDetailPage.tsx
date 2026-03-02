import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Activity,
  Clock,
  Key,
  Server,
  Settings,
  Terminal,
  Power,
  PowerOff,
  RefreshCw,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useWebSocket } from '@/lib/websocket';
import { useRealtimeStore } from '@/stores/realtime';
import { formatDate, formatRelativeTime, copyToClipboard } from '@/lib/utils';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import type { Device, SensorData } from '@/types';
import { useEffect } from 'react';

// Mock device data
const mockDevice: Device = {
  id: '1',
  deviceId: 'ESP32-001',
  name: 'Temperature Sensor A1',
  type: 'SENSOR',
  status: 'ACTIVE',
  edgeServerId: 'edge-1',
  publicKey: 'a1b2c3d4e5f6789012345678901234567890123456789012345678901234567890',
  metadata: {
    location: 'Building A, Floor 1',
    firmware: 'v1.2.3',
    manufacturer: 'ESP32',
  },
  lastSeenAt: new Date().toISOString(),
  createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
  updatedAt: new Date().toISOString(),
};

// Generate mock sensor data
const generateMockData = (): SensorData[] => {
  const data: SensorData[] = [];
  for (let i = 60; i >= 0; i--) {
    data.push({
      id: `data-${i}`,
      deviceId: 'ESP32-001',
      dataType: 'temperature',
      value: 20 + Math.random() * 10,
      unit: '°C',
      timestamp: new Date(Date.now() - i * 60 * 1000).toISOString(),
      encrypted: true,
      signature: null,
    });
  }
  return data;
};

export default function DeviceDetailPage() {
  const { deviceId } = useParams<{ deviceId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { subscribeToDevice, unsubscribeFromDevice } = useWebSocket();
  const { deviceData } = useRealtimeStore();

  const { data: device = mockDevice, isLoading } = useQuery({
    queryKey: ['device', deviceId],
    queryFn: async () => {
      return mockDevice;
    },
  });

  const { data: sensorData = generateMockData() } = useQuery({
    queryKey: ['device-data', deviceId],
    queryFn: async () => {
      return generateMockData();
    },
  });

  // Subscribe to real-time data
  useEffect(() => {
    if (device?.deviceId) {
      subscribeToDevice(device.deviceId);
      return () => unsubscribeFromDevice(device.deviceId);
    }
  }, [device?.deviceId, subscribeToDevice, unsubscribeFromDevice]);

  // Merge real-time data with fetched data
  const realtimeData = deviceData[device?.deviceId || ''] || [];
  const chartData = [...sensorData, ...realtimeData.map(d => ({
    id: `rt-${d.timestamp}`,
    deviceId: d.deviceId,
    dataType: d.dataType,
    value: d.value,
    unit: d.unit,
    timestamp: d.timestamp,
    encrypted: true,
    signature: null,
  }))].slice(-100);

  const getStatusBadge = (status: Device['status']) => {
    const variants = {
      REGISTERED: 'secondary',
      ACTIVE: 'success',
      INACTIVE: 'warning',
      REVOKED: 'destructive',
    } as const;
    return <Badge variant={variants[status]} className="text-lg px-3 py-1">{status}</Badge>;
  };

  const handleCopyKey = async () => {
    await copyToClipboard(device.publicKey);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{device.name}</h1>
          <p className="text-muted-foreground font-mono">{device.deviceId}</p>
        </div>
        <div className="flex gap-2">
          {device.status === 'ACTIVE' ? (
            <Button variant="destructive">
              <PowerOff className="h-4 w-4 mr-2" />
              Revoke
            </Button>
          ) : (
            <Button>
              <Power className="h-4 w-4 mr-2" />
              Activate
            </Button>
          )}
          <Button variant="outline">
            <Settings className="h-4 w-4 mr-2" />
            Configure
          </Button>
        </div>
      </div>

      {/* Device info cards */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            {getStatusBadge(device.status)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Type
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant="outline" className="text-lg px-3 py-1">
              {device.type}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Last Seen
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg font-semibold">
              {device.lastSeenAt ? formatRelativeTime(device.lastSeenAt) : 'Never'}
            </div>
            <div className="text-xs text-muted-foreground">
              {device.lastSeenAt && formatDate(device.lastSeenAt)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Server className="h-4 w-4" />
              Edge Server
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              to={`/edge-servers/${device.edgeServerId}`}
              className="text-lg font-semibold text-primary hover:underline"
            >
              {device.edgeServerId}
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Real-time data chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Real-time Data
          </CardTitle>
          <CardDescription>
            Sensor readings over the last 60 minutes
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis
                dataKey="timestamp"
                tickFormatter={(value) => new Date(value).toLocaleTimeString()}
                className="text-xs"
              />
              <YAxis
                domain={['auto', 'auto']}
                className="text-xs"
                tickFormatter={(value) => `${value.toFixed(1)}°C`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                }}
                labelFormatter={(label) => formatDate(label)}
                formatter={(value: number) => [`${value.toFixed(2)}°C`, 'Temperature']}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Device details */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Public Key */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Key className="h-5 w-5" />
              Public Key (Ed25519)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="p-4 bg-muted rounded-lg font-mono text-sm break-all">
              {device.publicKey}
            </div>
            <Button
              variant="outline"
              className="mt-4 w-full"
              onClick={handleCopyKey}
            >
              Copy Public Key
            </Button>
          </CardContent>
        </Card>

        {/* Metadata */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Metadata
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(device.metadata).map(([key, value]) => (
                <div key={key} className="flex justify-between items-center">
                  <span className="text-muted-foreground capitalize">
                    {key.replace(/_/g, ' ')}
                  </span>
                  <span className="font-medium">{String(value)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Device commands */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Terminal className="h-5 w-5" />
            Send Command
          </CardTitle>
          <CardDescription>
            Send commands to this device
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <Button variant="outline">Restart Device</Button>
            <Button variant="outline">Update Firmware</Button>
            <Button variant="outline">Request Status</Button>
            <Button variant="outline">Calibrate Sensor</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
