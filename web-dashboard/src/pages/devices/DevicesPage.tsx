import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  Filter,
  MoreHorizontal,
  Eye,
  Edit,
  Trash2,
  Power,
  PowerOff,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { deviceApi } from '@/lib/api';
import { formatRelativeTime, getStatusColor, truncate } from '@/lib/utils';
import type { Device } from '@/types';

// Mock devices for development
const mockDevices: Device[] = [
  {
    id: '1',
    deviceId: 'ESP32-001',
    name: 'Temperature Sensor A1',
    type: 'SENSOR',
    status: 'ACTIVE',
    edgeServerId: 'edge-1',
    publicKey: 'a1b2c3d4e5f6789012345678901234567890123456789012345678901234567890',
    metadata: { location: 'Building A, Floor 1' },
    lastSeenAt: new Date().toISOString(),
    createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '2',
    deviceId: 'RPI-002',
    name: 'Gateway Node B1',
    type: 'GATEWAY',
    status: 'ACTIVE',
    edgeServerId: 'edge-1',
    publicKey: 'b2c3d4e5f6789012345678901234567890123456789012345678901234567890ab',
    metadata: { location: 'Building B, Floor 1' },
    lastSeenAt: new Date().toISOString(),
    createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '3',
    deviceId: 'ACT-003',
    name: 'Smart Actuator C1',
    type: 'ACTUATOR',
    status: 'INACTIVE',
    edgeServerId: 'edge-2',
    publicKey: 'c3d4e5f6789012345678901234567890123456789012345678901234567890abcd',
    metadata: { location: 'Building C, Floor 2' },
    lastSeenAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export default function DevicesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const { data: devices = mockDevices, isLoading } = useQuery({
    queryKey: ['devices'],
    queryFn: async () => {
      // Return mock data for now
      return mockDevices;
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (deviceId: string) => deviceApi.revoke(deviceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['devices'] });
    },
  });

  const filteredDevices = devices.filter((device) => {
    const matchesSearch =
      device.name.toLowerCase().includes(search.toLowerCase()) ||
      device.deviceId.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || device.status === statusFilter;
    const matchesType = typeFilter === 'all' || device.type === typeFilter;
    return matchesSearch && matchesStatus && matchesType;
  });

  const getStatusBadge = (status: Device['status']) => {
    const variants = {
      REGISTERED: 'secondary',
      ACTIVE: 'success',
      INACTIVE: 'warning',
      REVOKED: 'destructive',
    } as const;
    return <Badge variant={variants[status]}>{status}</Badge>;
  };

  const getTypeBadge = (type: Device['type']) => {
    const variants = {
      SENSOR: 'default',
      ACTUATOR: 'secondary',
      GATEWAY: 'outline',
      EDGE: 'secondary',
    } as const;
    return <Badge variant={variants[type]}>{type}</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Devices</h1>
          <p className="text-muted-foreground">
            Manage your IoT devices and their configurations
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Add Device
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search devices..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
                <SelectItem value="REGISTERED">Registered</SelectItem>
                <SelectItem value="REVOKED">Revoked</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="SENSOR">Sensor</SelectItem>
                <SelectItem value="ACTUATOR">Actuator</SelectItem>
                <SelectItem value="GATEWAY">Gateway</SelectItem>
                <SelectItem value="EDGE">Edge</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Devices table */}
      <Card>
        <CardHeader>
          <CardTitle>All Devices ({filteredDevices.length})</CardTitle>
          <CardDescription>
            A list of all registered IoT devices in the system
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Device ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Seen</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredDevices.map((device) => (
                <TableRow key={device.id}>
                  <TableCell className="font-mono text-sm">
                    {device.deviceId}
                  </TableCell>
                  <TableCell>
                    <div>
                      <div className="font-medium">{device.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {truncate(device.publicKey, 20)}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{getTypeBadge(device.type)}</TableCell>
                  <TableCell>{getStatusBadge(device.status)}</TableCell>
                  <TableCell>
                    {device.lastSeenAt
                      ? formatRelativeTime(device.lastSeenAt)
                      : 'Never'}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link to={`/devices/${device.id}`}>
                            <Eye className="h-4 w-4 mr-2" />
                            View Details
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem>
                          <Edit className="h-4 w-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {device.status === 'ACTIVE' ? (
                          <DropdownMenuItem
                            onClick={() => revokeMutation.mutate(device.id)}
                            className="text-destructive"
                          >
                            <PowerOff className="h-4 w-4 mr-2" />
                            Revoke
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem>
                            <Power className="h-4 w-4 mr-2" />
                            Activate
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem className="text-destructive">
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {filteredDevices.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              No devices found matching your criteria
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
