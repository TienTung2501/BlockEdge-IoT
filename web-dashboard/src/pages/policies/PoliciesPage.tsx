import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Shield,
  ShieldCheck,
  ShieldX,
  MoreHorizontal,
  Edit,
  Trash2,
  Copy,
  Eye,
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/Dialog';
import { formatDate, formatRelativeTime } from '@/lib/utils';
import type { AccessPolicy } from '@/types';

// Mock policies
const mockPolicies: AccessPolicy[] = [
  {
    id: '1',
    name: 'Temperature Sensor Read Access',
    description: 'Allow operators to read temperature data from all sensors',
    subjectAttributes: { role: 'operator', department: 'monitoring' },
    objectAttributes: { type: 'sensor', dataType: 'temperature' },
    contextConditions: { timeOfDay: '09:00-18:00', weekday: true },
    actions: ['read', 'subscribe'],
    effect: 'PERMIT',
    priority: 100,
    isActive: true,
    createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '2',
    name: 'Actuator Control - Maintenance',
    description: 'Allow maintenance team to control actuators',
    subjectAttributes: { role: 'maintenance', clearanceLevel: 2 },
    objectAttributes: { type: 'actuator' },
    contextConditions: {},
    actions: ['read', 'write', 'control'],
    effect: 'PERMIT',
    priority: 90,
    isActive: true,
    createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '3',
    name: 'Deny Guest Access',
    description: 'Deny all access to guest users',
    subjectAttributes: { role: 'guest' },
    objectAttributes: {},
    contextConditions: {},
    actions: ['*'],
    effect: 'DENY',
    priority: 1000,
    isActive: true,
    createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '4',
    name: 'Admin Full Access',
    description: 'Grant full access to administrators',
    subjectAttributes: { role: 'admin' },
    objectAttributes: {},
    contextConditions: {},
    actions: ['*'],
    effect: 'PERMIT',
    priority: 50,
    isActive: true,
    createdAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: '5',
    name: 'Emergency Override',
    description: 'Allow emergency access during critical events',
    subjectAttributes: { hasEmergencyAccess: true },
    objectAttributes: {},
    contextConditions: { emergencyMode: true },
    actions: ['*'],
    effect: 'PERMIT',
    priority: 10,
    isActive: false,
    createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export default function PoliciesPage() {
  const [search, setSearch] = useState('');
  const [selectedPolicy, setSelectedPolicy] = useState<AccessPolicy | null>(null);

  const { data: policies = mockPolicies, isLoading } = useQuery({
    queryKey: ['policies'],
    queryFn: async () => mockPolicies,
  });

  const filteredPolicies = policies.filter(
    (policy) =>
      policy.name.toLowerCase().includes(search.toLowerCase()) ||
      policy.description?.toLowerCase().includes(search.toLowerCase())
  );

  const getEffectBadge = (effect: AccessPolicy['effect']) => {
    if (effect === 'PERMIT') {
      return (
        <Badge variant="success" className="flex items-center gap-1">
          <ShieldCheck className="h-3 w-3" />
          PERMIT
        </Badge>
      );
    }
    return (
      <Badge variant="destructive" className="flex items-center gap-1">
        <ShieldX className="h-3 w-3" />
        DENY
      </Badge>
    );
  };

  // Stats
  const stats = {
    total: policies.length,
    active: policies.filter((p) => p.isActive).length,
    permit: policies.filter((p) => p.effect === 'PERMIT').length,
    deny: policies.filter((p) => p.effect === 'DENY').length,
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Access Policies</h1>
          <p className="text-muted-foreground">
            Manage HoBAC (Higher-order Attribute-Based Access Control) policies
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Create Policy
        </Button>
      </div>

      {/* Stats cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Policies
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Policies
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{stats.active}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Permit Rules
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">{stats.permit}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Deny Rules
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">{stats.deny}</div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search policies..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Policies table */}
      <Card>
        <CardHeader>
          <CardTitle>All Policies ({filteredPolicies.length})</CardTitle>
          <CardDescription>
            Access control policies defining who can access what resources
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Policy</TableHead>
                <TableHead>Effect</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Actions</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredPolicies.map((policy) => (
                <TableRow key={policy.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-muted rounded-lg">
                        <Shield className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="font-medium">{policy.name}</div>
                        <div className="text-xs text-muted-foreground line-clamp-1">
                          {policy.description}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{getEffectBadge(policy.effect)}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{policy.priority}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {policy.actions.slice(0, 3).map((action) => (
                        <Badge key={action} variant="secondary" className="text-xs">
                          {action}
                        </Badge>
                      ))}
                      {policy.actions.length > 3 && (
                        <Badge variant="secondary" className="text-xs">
                          +{policy.actions.length - 3}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {policy.isActive ? (
                      <Badge variant="success">Active</Badge>
                    ) : (
                      <Badge variant="secondary">Inactive</Badge>
                    )}
                  </TableCell>
                  <TableCell>{formatRelativeTime(policy.updatedAt)}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setSelectedPolicy(policy)}>
                          <Eye className="h-4 w-4 mr-2" />
                          View Details
                        </DropdownMenuItem>
                        <DropdownMenuItem>
                          <Edit className="h-4 w-4 mr-2" />
                          Edit Policy
                        </DropdownMenuItem>
                        <DropdownMenuItem>
                          <Copy className="h-4 w-4 mr-2" />
                          Duplicate
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem>
                          {policy.isActive ? 'Deactivate' : 'Activate'}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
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
        </CardContent>
      </Card>

      {/* Policy detail dialog */}
      <Dialog open={!!selectedPolicy} onOpenChange={() => setSelectedPolicy(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedPolicy?.name}</DialogTitle>
            <DialogDescription>{selectedPolicy?.description}</DialogDescription>
          </DialogHeader>

          {selectedPolicy && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="font-medium mb-2">Effect</h4>
                  {getEffectBadge(selectedPolicy.effect)}
                </div>
                <div>
                  <h4 className="font-medium mb-2">Priority</h4>
                  <Badge variant="outline">{selectedPolicy.priority}</Badge>
                </div>
              </div>

              <div>
                <h4 className="font-medium mb-2">Subject Attributes</h4>
                <pre className="p-3 bg-muted rounded-lg text-sm overflow-auto">
                  {JSON.stringify(selectedPolicy.subjectAttributes, null, 2)}
                </pre>
              </div>

              <div>
                <h4 className="font-medium mb-2">Object Attributes</h4>
                <pre className="p-3 bg-muted rounded-lg text-sm overflow-auto">
                  {JSON.stringify(selectedPolicy.objectAttributes, null, 2)}
                </pre>
              </div>

              <div>
                <h4 className="font-medium mb-2">Context Conditions</h4>
                <pre className="p-3 bg-muted rounded-lg text-sm overflow-auto">
                  {JSON.stringify(selectedPolicy.contextConditions, null, 2)}
                </pre>
              </div>

              <div>
                <h4 className="font-medium mb-2">Actions</h4>
                <div className="flex flex-wrap gap-2">
                  {selectedPolicy.actions.map((action) => (
                    <Badge key={action}>{action}</Badge>
                  ))}
                </div>
              </div>

              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Created: {formatDate(selectedPolicy.createdAt)}</span>
                <span>Updated: {formatDate(selectedPolicy.updatedAt)}</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
