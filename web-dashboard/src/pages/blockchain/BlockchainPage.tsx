import { useQuery } from '@tanstack/react-query';
import {
  Link2,
  ExternalLink,
  CheckCircle,
  Clock,
  XCircle,
  Activity,
  Wallet,
  RefreshCw,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { formatDate, formatRelativeTime, truncate } from '@/lib/utils';
import type { BlockchainTransaction } from '@/types';

// Mock transactions
const mockTransactions: BlockchainTransaction[] = [
  {
    id: '1',
    txHash: 'tx1abc123def456789012345678901234567890abcdef1234567890abcdef123456',
    type: 'REGISTER_IDENTITY',
    entityId: 'ESP32-001',
    status: 'CONFIRMED',
    blockNumber: 12345678,
    metadata: { deviceName: 'Temperature Sensor A1' },
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '2',
    txHash: 'tx2def456789012345678901234567890abcdef1234567890abcdef123456789abc',
    type: 'STORE_SESSION_KEY',
    entityId: 'RPI-002',
    status: 'CONFIRMED',
    blockNumber: 12345679,
    metadata: { keyHash: 'sha256...' },
    createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '3',
    txHash: 'tx3ghi789012345678901234567890abcdef1234567890abcdef123456789abcdef',
    type: 'REGISTER_POLICY',
    entityId: 'policy-1',
    status: 'PENDING',
    blockNumber: null,
    metadata: { policyName: 'Temperature Sensor Read Access' },
    createdAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
  },
  {
    id: '4',
    txHash: 'tx4jkl012345678901234567890abcdef1234567890abcdef123456789abcdef012',
    type: 'REVOKE_IDENTITY',
    entityId: 'ACT-003',
    status: 'FAILED',
    blockNumber: null,
    metadata: { reason: 'Insufficient funds' },
    createdAt: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '5',
    txHash: 'tx5mno345678901234567890abcdef1234567890abcdef123456789abcdef012345',
    type: 'REGISTER_IDENTITY',
    entityId: 'EDGE-NYC-001',
    status: 'CONFIRMED',
    blockNumber: 12345670,
    metadata: { serverName: 'New York Edge Server' },
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  },
];

export default function BlockchainPage() {
  const { data: transactions = mockTransactions, isLoading } = useQuery({
    queryKey: ['blockchain-transactions'],
    queryFn: async () => mockTransactions,
  });

  const getStatusIcon = (status: BlockchainTransaction['status']) => {
    switch (status) {
      case 'CONFIRMED':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'PENDING':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'FAILED':
        return <XCircle className="h-4 w-4 text-red-500" />;
    }
  };

  const getStatusBadge = (status: BlockchainTransaction['status']) => {
    const variants = {
      CONFIRMED: 'success',
      PENDING: 'warning',
      FAILED: 'destructive',
    } as const;
    return <Badge variant={variants[status]}>{status}</Badge>;
  };

  const getTypeBadge = (type: BlockchainTransaction['type']) => {
    const labels = {
      REGISTER_IDENTITY: 'Register Identity',
      REVOKE_IDENTITY: 'Revoke Identity',
      STORE_SESSION_KEY: 'Store Session Key',
      REGISTER_POLICY: 'Register Policy',
    };
    return <Badge variant="outline">{labels[type]}</Badge>;
  };

  // Stats
  const stats = {
    total: transactions.length,
    confirmed: transactions.filter((t) => t.status === 'CONFIRMED').length,
    pending: transactions.filter((t) => t.status === 'PENDING').length,
    failed: transactions.filter((t) => t.status === 'FAILED').length,
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Blockchain</h1>
          <p className="text-muted-foreground">
            Cardano blockchain transactions for identity and policy management
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <Wallet className="h-4 w-4 mr-2" />
            View Wallet
          </Button>
          <Button variant="outline">
            <RefreshCw className="h-4 w-4 mr-2" />
            Sync
          </Button>
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Transactions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              Confirmed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{stats.confirmed}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Clock className="h-4 w-4 text-yellow-500" />
              Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-yellow-600">{stats.pending}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <XCircle className="h-4 w-4 text-red-500" />
              Failed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-red-600">{stats.failed}</div>
          </CardContent>
        </Card>
      </div>

      {/* Network info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Network Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <div>
              <div className="text-sm text-muted-foreground">Network</div>
              <div className="font-medium">Cardano Preview Testnet</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground">Latest Block</div>
              <div className="font-medium font-mono">12,345,680</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground">Epoch</div>
              <div className="font-medium">456</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground">Slot</div>
              <div className="font-medium font-mono">98,765,432</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Transactions table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Transactions</CardTitle>
          <CardDescription>
            Blockchain transactions for identity registration, revocation, and policy management
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Transaction Hash</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Block</TableHead>
                <TableHead>Time</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((tx) => (
                <TableRow key={tx.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Link2 className="h-4 w-4 text-muted-foreground" />
                      <code className="text-xs">{truncate(tx.txHash, 20)}</code>
                    </div>
                  </TableCell>
                  <TableCell>{getTypeBadge(tx.type)}</TableCell>
                  <TableCell>
                    <code className="text-sm">{tx.entityId}</code>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getStatusIcon(tx.status)}
                      {getStatusBadge(tx.status)}
                    </div>
                  </TableCell>
                  <TableCell>
                    {tx.blockNumber ? (
                      <code className="text-sm">#{tx.blockNumber.toLocaleString()}</code>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>{formatRelativeTime(tx.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-2"
                      onClick={() =>
                        window.open(
                          `https://preview.cardanoscan.io/transaction/${tx.txHash}`,
                          '_blank'
                        )
                      }
                    >
                      <ExternalLink className="h-4 w-4" />
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Smart Contracts info */}
      <Card>
        <CardHeader>
          <CardTitle>Smart Contracts</CardTitle>
          <CardDescription>
            Aiken smart contracts deployed on Cardano
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <div className="font-medium">Identity Registry</div>
                <div className="text-sm text-muted-foreground">
                  Manages device and server identity on-chain
                </div>
              </div>
              <Badge variant="success">Deployed</Badge>
            </div>
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <div className="font-medium">Session Key Registry</div>
                <div className="text-sm text-muted-foreground">
                  Stores session key hashes for verification
                </div>
              </div>
              <Badge variant="success">Deployed</Badge>
            </div>
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <div className="font-medium">HoBAC Controller</div>
                <div className="text-sm text-muted-foreground">
                  Access control policy enforcement
                </div>
              </div>
              <Badge variant="success">Deployed</Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
