# Deployment Guide

This guide covers deploying the IoT Edge Authentication System in various environments.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Environment Configuration](#environment-configuration)
- [Development Deployment](#development-deployment)
- [Production Deployment](#production-deployment)
- [Docker Deployment](#docker-deployment)
- [Smart Contract Deployment](#smart-contract-deployment)
- [Monitoring & Logging](#monitoring--logging)
- [Troubleshooting](#troubleshooting)

## Prerequisites

### System Requirements

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| CPU | 2 cores | 4 cores |
| RAM | 2 GB | 4 GB |
| Storage | 10 GB | 50 GB |
| Node.js | 18.x | 20.x |

### Required Software

- Node.js 18+
- npm or yarn
- Git
- Aiken (for smart contracts)
- Docker (optional, for containerized deployment)

### External Services

- **Blockfrost API Key**: For Cardano blockchain interaction
  - Sign up at: https://blockfrost.io
  - Create a project for Preprod or Mainnet

## Environment Configuration

### Environment Variables

Create a `.env` file in the project root:

```bash
# Server Configuration
NODE_ENV=production
PORT=3000
HOST=0.0.0.0

# Blockchain Configuration
CARDANO_NETWORK=Preprod          # Preprod | Mainnet
BLOCKFROST_API_KEY=your_api_key_here

# Security
JWT_SECRET=your-super-secret-jwt-key-change-in-production
SESSION_TIMEOUT=3600000          # 1 hour in milliseconds
PRESHARED_KEY_LENGTH=32

# Rate Limiting
RATE_LIMIT_WINDOW=60000          # 1 minute
RATE_LIMIT_MAX_REQUESTS=100

# Logging
LOG_LEVEL=info                   # debug | info | warn | error
LOG_FORMAT=json

# TLS/SSL (Production)
TLS_ENABLED=true
TLS_CERT_PATH=/etc/ssl/certs/server.crt
TLS_KEY_PATH=/etc/ssl/private/server.key
```

### Configuration File

Create `config/default.json`:

```json
{
  "server": {
    "port": 3000,
    "host": "0.0.0.0",
    "corsOrigins": ["https://your-domain.com"]
  },
  "blockchain": {
    "network": "Preprod",
    "confirmations": 1,
    "retryAttempts": 3,
    "retryDelay": 1000
  },
  "authentication": {
    "sessionTimeout": 3600000,
    "maxAuthAttempts": 5,
    "lockoutDuration": 300000
  },
  "accessControl": {
    "defaultDecision": "deny",
    "policyRefreshInterval": 60000,
    "cacheEnabled": true
  }
}
```

## Development Deployment

### Step 1: Clone and Install

```bash
git clone https://github.com/your-org/iot-edge-authentication.git
cd iot-edge-authentication
npm install
```

### Step 2: Build Project

```bash
npm run build
```

### Step 3: Run Development Server

```bash
npm run dev
```

The server will start at `http://localhost:3000`.

### Step 4: Run Tests

```bash
npm test
```

### Development Tools

```bash
# Watch mode (auto-reload on changes)
npm run dev:watch

# Type checking
npm run typecheck

# Linting
npm run lint
```

## Production Deployment

### Step 1: Build for Production

```bash
# Install production dependencies only
npm ci --production

# Build TypeScript
npm run build

# Verify build
ls -la dist/
```

### Step 2: Set Environment Variables

```bash
export NODE_ENV=production
export PORT=3000
export BLOCKFROST_API_KEY=your_production_key
export CARDANO_NETWORK=Mainnet
```

### Step 3: Start with Process Manager

Using PM2:

```bash
# Install PM2
npm install -g pm2

# Start application
pm2 start dist/src/index.js --name "iot-edge-auth"

# Configure startup
pm2 startup
pm2 save

# Monitor
pm2 monit
```

PM2 Ecosystem File (`ecosystem.config.js`):

```javascript
module.exports = {
  apps: [{
    name: 'iot-edge-auth',
    script: 'dist/src/index.js',
    instances: 'max',
    exec_mode: 'cluster',
    env_production: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    time: true
  }]
};
```

### Step 4: Configure Reverse Proxy (Nginx)

```nginx
upstream iot_edge_auth {
    server 127.0.0.1:3000;
    keepalive 64;
}

server {
    listen 443 ssl http2;
    server_name api.iot-edge.example.com;

    ssl_certificate /etc/letsencrypt/live/api.iot-edge.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.iot-edge.example.com/privkey.pem;

    location / {
        proxy_pass http://iot_edge_auth;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /ws {
        proxy_pass http://iot_edge_auth;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 86400;
    }
}
```

### Step 5: Setup SSL with Let's Encrypt

```bash
# Install Certbot
apt-get install certbot python3-certbot-nginx

# Get certificate
certbot --nginx -d api.iot-edge.example.com

# Auto-renewal
certbot renew --dry-run
```

## Docker Deployment

### Dockerfile

```dockerfile
# Build stage
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Production stage
FROM node:20-alpine

WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package*.json ./

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "dist/src/index.js"]
```

### Docker Compose

```yaml
version: '3.8'

services:
  iot-edge-auth:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - BLOCKFROST_API_KEY=${BLOCKFROST_API_KEY}
      - CARDANO_NETWORK=Preprod
    volumes:
      - ./logs:/app/logs
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "wget", "-q", "--spider", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/ssl
    depends_on:
      - iot-edge-auth
```

### Build and Run

```bash
# Build image
docker build -t iot-edge-auth .

# Run container
docker run -d \
  -p 3000:3000 \
  -e BLOCKFROST_API_KEY=your_key \
  -e CARDANO_NETWORK=Preprod \
  --name iot-edge-auth \
  iot-edge-auth

# With Docker Compose
docker-compose up -d
```

## Smart Contract Deployment

### Step 1: Build Contracts

```bash
cd smartcontract
aiken build
```

### Step 2: Generate Plutus Scripts

```bash
aiken build --trace-level verbose
```

The compiled validators will be in `smartcontract/build/`.

### Step 3: Deploy to Testnet

```typescript
import { Lucid, Blockfrost } from '@lucid-evolution/lucid';
import * as fs from 'fs';

async function deployContracts() {
  const lucid = await Lucid.new(
    new Blockfrost(
      'https://cardano-preprod.blockfrost.io/api/v0',
      process.env.BLOCKFROST_API_KEY
    ),
    'Preprod'
  );

  // Load wallet
  lucid.selectWalletFromPrivateKey(
    fs.readFileSync('./wallet.sk', 'utf8')
  );

  // Load compiled validators
  const identityRegistry = JSON.parse(
    fs.readFileSync('./smartcontract/build/identity_registry/spend.json', 'utf8')
  );

  // Create script reference UTxO
  const tx = await lucid
    .newTx()
    .pay.ToContract(
      await lucid.utils.validatorToAddress(identityRegistry),
      { inline: Data.void() },
      { lovelace: 2000000n }
    )
    .complete();

  const signedTx = await tx.sign().complete();
  const txHash = await signedTx.submit();
  
  console.log(`Deployment TX: ${txHash}`);
  
  return txHash;
}
```

### Step 4: Record Contract Addresses

After deployment, save the contract addresses:

```json
{
  "network": "Preprod",
  "contracts": {
    "identityRegistry": {
      "address": "addr_test1...",
      "scriptHash": "abc123..."
    },
    "sessionKeyRegistry": {
      "address": "addr_test1...",
      "scriptHash": "def456..."
    },
    "hobacController": {
      "address": "addr_test1...",
      "scriptHash": "ghi789..."
    }
  },
  "deployedAt": "2024-01-01T00:00:00Z"
}
```

## Monitoring & Logging

### Application Logging

```typescript
import winston from 'winston';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});
```

### Health Check Endpoint

```typescript
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version
  });
});
```

### Prometheus Metrics

```typescript
import { collectDefaultMetrics, Registry, Counter, Histogram } from 'prom-client';

const register = new Registry();
collectDefaultMetrics({ register });

// Custom metrics
const authCounter = new Counter({
  name: 'auth_attempts_total',
  help: 'Total authentication attempts',
  labelNames: ['status']
});

const accessLatency = new Histogram({
  name: 'access_evaluation_duration_seconds',
  help: 'Access control evaluation duration',
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1]
});

register.registerMetric(authCounter);
register.registerMetric(accessLatency);

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});
```

## Troubleshooting

### Common Issues

#### 1. Blockchain Connection Failed

```
Error: Failed to connect to Blockfrost API
```

**Solution:**
- Verify BLOCKFROST_API_KEY is correct
- Check network connectivity
- Ensure correct network (Preprod vs Mainnet)

#### 2. Session Establishment Failed

```
Error: Invalid commitment hash
```

**Solution:**
- Check clock synchronization between devices
- Verify preshared keys match
- Check for nonce replay

#### 3. Access Control Denied

```
Error: Access denied - No matching policy
```

**Solution:**
- Verify entity is registered
- Check policy validity period
- Review policy conditions

#### 4. WebSocket Connection Drops

```
Error: WebSocket connection closed unexpectedly
```

**Solution:**
- Increase proxy timeout settings
- Enable WebSocket keepalive
- Check for network firewalls

### Debug Mode

Enable verbose logging:

```bash
DEBUG=* npm run dev
```

### Performance Tuning

```bash
# Increase Node.js memory
NODE_OPTIONS="--max-old-space-size=4096" node dist/src/index.js

# Enable garbage collection logging
NODE_OPTIONS="--trace-gc" node dist/src/index.js
```

### Database Connections

For high-load scenarios, consider adding a caching layer:

```typescript
import Redis from 'ioredis';

const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: 6379
});

// Cache session data
await redis.set(`session:${sessionId}`, JSON.stringify(session), 'EX', 3600);
```

---

## Support

For issues and support:
- GitHub Issues: https://github.com/your-org/iot-edge-authentication/issues
- Documentation: https://docs.iot-edge.example.com
- Email: support@iot-edge.example.com
