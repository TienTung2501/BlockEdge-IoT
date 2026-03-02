import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Search, Server, MapPin, Wifi, WifiOff, MoreHorizontal } from 'lucide-react';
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
import { formatRelativeTime, truncate } from '@/lib/utils';
import type { EdgeServer } from '@/types';

// Mock edge servers
const mockEdgeServers: EdgeServer[] = [
  {
    id: 'edge-1',
    serverId: 'EDGE-NYC-001',
    name: 'New York Edge Server',
    endpoint: 'wss://edge-nyc.iot-system.com:8443',
    location: 'New York, USA',
    status: 'ACTIVE',
    publicKey: 'ed1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcd',
    createdAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
    _count: { devices: 45 },
  },
  {
    id: 'edge-2',
    serverId: 'EDGE-LON-001',
    name: 'London Edge Server',
    endpoint: 'wss://edge-lon.iot-system.com:8443',
    location: 'London, UK',
    status: 'ACTIVE',
    publicKey: 'ed2345678901bcdef01234567890abcdef1234567890abcdef1234567890abce',
    createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
    _count: { devices: 38 },
  },
  {
    id: 'edge-3',
    serverId: 'EDGE-TKY-001',
    name: 'Tokyo Edge Server',
    endpoint: 'wss://edge-tky.iot-system.com:8443',
    location: 'Tokyo, Japan',
    status: 'MAINTENANCE',
    publicKey: 'ed3456789012cdef012345678901abcdef1234567890abcdef1234567890abcf',
    createdAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
    _count: { devices: 52 },
  },
  {
    id: 'edge-4',
    serverId: 'EDGE-SYD-001',
    name: 'Sydney Edge Server',
    endpoint: 'wss://edge-syd.iot-system.com:8443',
    location: 'Sydney, Australia',
    status: 'INACTIVE',
    publicKey: 'ed4567890123def0123456789012bcdef1234567890abcdef1234567890abcd0',
    createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
    _count: { devices: 21 },
  },
];

export default function EdgeServersPage() {
  const [search, setSearch] = useState('');

  const { data: servers = mockEdgeServers, isLoading } = useQuery({
    queryKey: ['edge-servers'],
    queryFn: async () => mockEdgeServers,
  });

  const filteredServers = servers.filter(
    (server) =>
      server.name.toLowerCase().includes(search.toLowerCase()) ||
      server.serverId.toLowerCase().includes(search.toLowerCase()) ||
      server.location?.toLowerCase().includes(search.toLowerCase())
  );

  const getStatusBadge = (status: EdgeServer['status']) => {
    const variants = {
      ACTIVE: 'success',
      INACTIVE: 'warning',
      MAINTENANCE: 'secondary',
    } as const;
    return <Badge variant={variants[status]}>{status}</Badge>;
  };

  const getStatusIcon = (status: EdgeServer['status']) => {
    if (status === 'ACTIVE') {
      return <Wifi className="h-4 w-4 text-green-500" />;
    }
    return <WifiOff className="h-4 w-4 text-gray-400" />;
  };

  // Stats
  const stats = {
    total: servers.length,
    active: servers.filter((s) => s.status === 'ACTIVE').length,
    totalDevices: servers.reduce((acc, s) => acc + (s._count?.devices || 0), 0),
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Edge Servers</h1>
          <p className="text-muted-foreground">
            Manage your edge computing infrastructure
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Add Edge Server
        </Button>
      </div>

      {/* Stats cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Servers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Servers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{stats.active}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Connected Devices
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.totalDevices}</div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search edge servers..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Servers table */}
      <Card>
        <CardHeader>
          <CardTitle>All Edge Servers ({filteredServers.length})</CardTitle>
          <CardDescription>
            Edge computing nodes that process and relay IoT data
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Server</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Endpoint</TableHead>
                <TableHead>Devices</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Updated</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredServers.map((server) => (
                <TableRow key={server.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-muted rounded-lg">
                        <Server className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="font-medium">{server.name}</div>
                        <div className="text-xs text-muted-foreground font-mono">
                          {server.serverId}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      {server.location || 'Unknown'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <code className="text-xs bg-muted px-2 py-1 rounded">
                      {truncate(server.endpoint, 30)}
                    </code>
                  </TableCell>
                  <TableCell>
                    <span className="font-medium">{server._count?.devices || 0}</span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getStatusIcon(server.status)}
                      {getStatusBadge(server.status)}
                    </div>
                  </TableCell>
                  <TableCell>{formatRelativeTime(server.updatedAt)}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem>View Details</DropdownMenuItem>
                        <DropdownMenuItem>View Devices</DropdownMenuItem>
                        <DropdownMenuItem>Configure</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem>Health Check</DropdownMenuItem>
                        <DropdownMenuItem>View Logs</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive">
                          Remove Server
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
