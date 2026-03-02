# Installation & Configuration Guide

## IoT Verify Edge - Hướng dẫn Cài đặt và Cấu hình

| Thông tin tài liệu | |
|-------------------|---|
| **Phiên bản** | 1.0.0 |
| **Ngày tạo** | 2024-01-22 |
| **Cập nhật lần cuối** | 2024-02-05 |
| **Đối tượng** | DevOps, System Admin, Developers |

---

## Mục lục

1. [Tổng quan](#1-tổng-quan)
2. [Yêu cầu hệ thống](#2-yêu-cầu-hệ-thống)
3. [Cài đặt môi trường Development](#3-cài-đặt-môi-trường-development)
4. [Cài đặt với Docker](#4-cài-đặt-với-docker)
5. [Cấu hình hệ thống](#5-cấu-hình-hệ-thống)
6. [Cài đặt Production](#6-cài-đặt-production)
7. [Cấu hình Cardano Node](#7-cấu-hình-cardano-node)
8. [Cấu hình thiết bị IoT](#8-cấu-hình-thiết-bị-iot)
9. [Verification & Health Check](#9-verification--health-check)
10. [Troubleshooting](#10-troubleshooting)

---

## 1. Tổng quan

### 1.1 Kiến trúc triển khai

```
                                    ┌─────────────────┐
                                    │   Load Balancer │
                                    │    (Nginx/HAProxy)
                                    └────────┬────────┘
                                             │
              ┌──────────────────────────────┼──────────────────────────────┐
              │                              │                              │
      ┌───────▼───────┐             ┌────────▼────────┐             ┌───────▼───────┐
      │  Backend #1   │             │   Backend #2    │             │  Backend #N   │
      │ (Node.js/TS)  │             │  (Node.js/TS)   │             │ (Node.js/TS)  │
      └───────┬───────┘             └────────┬────────┘             └───────┬───────┘
              │                              │                              │
              └──────────────────────────────┼──────────────────────────────┘
                                             │
                      ┌──────────────────────┼──────────────────────┐
                      │                      │                      │
              ┌───────▼───────┐      ┌───────▼───────┐      ┌───────▼───────┐
              │  PostgreSQL   │      │     Redis     │      │ Cardano Node  │
              │   Primary     │      │    Cluster    │      │   (Blockfrost)│
              └───────────────┘      └───────────────┘      └───────────────┘

        ┌─────────────┐  ┌─────────────┐  ┌─────────────┐
        │ Edge Server │  │ Edge Server │  │ Edge Server │
        │   (Rust)    │  │   (Rust)    │  │   (Rust)    │
        └──────┬──────┘  └──────┬──────┘  └──────┬──────┘
               │                │                │
        ┌──────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐
        │ IoT Devices │  │ IoT Devices │  │ IoT Devices │
        └─────────────┘  └─────────────┘  └─────────────┘
```

### 1.2 Components

| Component | Technology | Port | Description |
|-----------|-----------|------|-------------|
| Backend API | Node.js + TypeScript | 3000 | REST API chính |
| Edge Server | Rust + Tokio | 8080 (TCP), 8081 (WS) | Gateway cho IoT |
| Web Dashboard | React + Vite | 5173 (dev), 80/443 (prod) | Giao diện quản lý |
| Mobile App | React Native + Expo | - | App di động |
| PostgreSQL | PostgreSQL 15+ | 5432 | Database chính |
| Redis | Redis 7+ | 6379 | Cache & Session |
| Cardano Node | Cardano / Blockfrost | - | Blockchain |

---

## 2. Yêu cầu hệ thống

### 2.1 Development Environment

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| **CPU** | 4 cores | 8+ cores |
| **RAM** | 8 GB | 16 GB |
| **Disk** | 50 GB SSD | 100 GB SSD |
| **OS** | Windows 10/11, macOS 12+, Ubuntu 22.04+ | Ubuntu 22.04 LTS |

### 2.2 Production Environment

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| **CPU** | 8 cores | 16+ cores |
| **RAM** | 16 GB | 32 GB |
| **Disk** | 200 GB SSD | 500 GB NVMe SSD |
| **Network** | 100 Mbps | 1 Gbps |
| **OS** | Ubuntu 22.04 LTS | Ubuntu 22.04 LTS |

### 2.3 Edge Server (Per Instance)

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| **CPU** | 2 cores | 4 cores |
| **RAM** | 2 GB | 4 GB |
| **Disk** | 20 GB SSD | 50 GB SSD |
| **Network** | 10 Mbps | 100 Mbps |

### 2.4 Software Requirements

| Software | Version | Purpose |
|----------|---------|---------|
| **Node.js** | 18.x LTS or 20.x LTS | Backend & Web Dashboard |
| **npm** | 9.x+ | Package manager |
| **Rust** | 1.75+ | Edge Server |
| **Docker** | 24.x+ | Containerization |
| **Docker Compose** | 2.x+ | Container orchestration |
| **PostgreSQL** | 15.x+ | Primary database |
| **Redis** | 7.x+ | Caching |
| **Git** | 2.40+ | Version control |

---

## 3. Cài đặt môi trường Development

### 3.1 Chuẩn bị hệ thống (Ubuntu 22.04)

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install essential tools
sudo apt install -y \
    build-essential \
    curl \
    wget \
    git \
    pkg-config \
    libssl-dev \
    libpq-dev

# Install Node.js 20.x
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verify Node.js installation
node --version   # Should be v20.x.x
npm --version    # Should be 10.x.x

# Install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source $HOME/.cargo/env

# Verify Rust installation
rustc --version   # Should be 1.75+
cargo --version

# Install Docker
sudo apt install -y docker.io docker-compose-plugin
sudo usermod -aG docker $USER
newgrp docker

# Verify Docker installation
docker --version
docker compose version
```

### 3.2 Chuẩn bị hệ thống (macOS)

```bash
# Install Homebrew (if not installed)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install dependencies
brew install node@20 rust postgresql@15 redis git

# Add Node.js to PATH
echo 'export PATH="/opt/homebrew/opt/node@20/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc

# Verify installations
node --version
rustc --version

# Install Docker Desktop from https://docker.com/products/docker-desktop
```

### 3.3 Chuẩn bị hệ thống (Windows)

```powershell
# Install Chocolatey (Run as Administrator)
Set-ExecutionPolicy Bypass -Scope Process -Force
[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072
iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

# Install dependencies
choco install nodejs-lts rust git docker-desktop -y

# Restart PowerShell and verify
node --version
rustc --version
docker --version
```

### 3.4 Clone và cấu hình Project

```bash
# Clone repository
git clone https://github.com/your-org/iot-verify-edge.git
cd iot-verify-edge

# Install Node.js dependencies
npm install

# Copy environment file
cp .env.example .env

# Edit .env with your configuration
nano .env  # or vim, code, etc.
```

### 3.5 Khởi động Database (Local)

```bash
# Start PostgreSQL and Redis with Docker
docker compose up -d postgres redis

# Wait for services to be ready
sleep 10

# Run database migrations
npm run db:migrate

# Seed initial data (optional)
npm run db:seed
```

### 3.6 Khởi động Development Servers

```bash
# Terminal 1: Backend API
npm run dev:backend

# Terminal 2: Edge Server (Rust)
cd edge-server
cargo run --release

# Terminal 3: Web Dashboard
cd web-dashboard
npm run dev

# Terminal 4: Mobile App (optional)
cd mobile-app
npm run start
```

---

## 4. Cài đặt với Docker

### 4.1 Docker Compose - Development

```yaml
# docker-compose.yml
version: '3.8'

services:
  # PostgreSQL Database
  postgres:
    image: postgres:15-alpine
    container_name: iot-postgres
    environment:
      POSTGRES_USER: iot_user
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-iot_password}
      POSTGRES_DB: iot_verify_edge
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./scripts/init-db.sql:/docker-entrypoint-initdb.d/init.sql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U iot_user -d iot_verify_edge"]
      interval: 10s
      timeout: 5s
      retries: 5

  # Redis Cache
  redis:
    image: redis:7-alpine
    container_name: iot-redis
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    command: redis-server --appendonly yes
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  # Backend API
  backend:
    build:
      context: .
      dockerfile: Dockerfile.backend
    container_name: iot-backend
    environment:
      NODE_ENV: development
      DATABASE_URL: postgresql://iot_user:${POSTGRES_PASSWORD:-iot_password}@postgres:5432/iot_verify_edge
      REDIS_URL: redis://redis:6379
      BLOCKFROST_API_KEY: ${BLOCKFROST_API_KEY}
      JWT_SECRET: ${JWT_SECRET}
    ports:
      - "3000:3000"
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    volumes:
      - ./src:/app/src
      - ./package.json:/app/package.json

  # Edge Server (Rust)
  edge-server:
    build:
      context: ./edge-server
      dockerfile: Dockerfile
    container_name: iot-edge-server
    environment:
      BACKEND_URL: http://backend:3000
      TCP_PORT: 8080
      WS_PORT: 8081
      RUST_LOG: info
    ports:
      - "8080:8080"
      - "8081:8081"
    depends_on:
      - backend

  # Web Dashboard
  web-dashboard:
    build:
      context: ./web-dashboard
      dockerfile: Dockerfile.dev
    container_name: iot-web-dashboard
    environment:
      VITE_API_URL: http://localhost:3000
    ports:
      - "5173:5173"
    volumes:
      - ./web-dashboard/src:/app/src
    depends_on:
      - backend

volumes:
  postgres_data:
  redis_data:

networks:
  default:
    name: iot-network
```

### 4.2 Docker Compose Commands

```bash
# Build all images
docker compose build

# Start all services
docker compose up -d

# View logs
docker compose logs -f

# View logs for specific service
docker compose logs -f backend

# Stop all services
docker compose down

# Stop and remove volumes (reset data)
docker compose down -v

# Restart specific service
docker compose restart backend

# Scale Edge Server
docker compose up -d --scale edge-server=3

# Execute command in container
docker compose exec backend npm run db:migrate
docker compose exec postgres psql -U iot_user -d iot_verify_edge
```

### 4.3 Dockerfile - Backend

```dockerfile
# Dockerfile.backend
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy source
COPY tsconfig.json ./
COPY src ./src

# Build TypeScript
RUN npm run build

# Production image
FROM node:20-alpine

WORKDIR /app

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Copy built application
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./

# Change ownership
RUN chown -R nodejs:nodejs /app

USER nodejs

EXPOSE 3000

CMD ["node", "dist/index.js"]
```

### 4.4 Dockerfile - Edge Server (Rust)

```dockerfile
# edge-server/Dockerfile
FROM rust:1.75-alpine AS builder

RUN apk add --no-cache musl-dev openssl-dev

WORKDIR /app

# Copy manifests
COPY Cargo.toml Cargo.lock ./

# Create dummy src for caching dependencies
RUN mkdir src && echo "fn main() {}" > src/main.rs
RUN cargo build --release && rm -rf src

# Copy actual source
COPY src ./src
RUN touch src/main.rs
RUN cargo build --release

# Production image
FROM alpine:3.19

RUN apk add --no-cache ca-certificates

# Create non-root user
RUN addgroup -g 1001 -S edgeserver && \
    adduser -S edgeserver -u 1001

WORKDIR /app

COPY --from=builder /app/target/release/edge-server .

RUN chown -R edgeserver:edgeserver /app

USER edgeserver

EXPOSE 8080 8081

CMD ["./edge-server"]
```

---

## 5. Cấu hình hệ thống

### 5.1 Environment Variables

```bash
# .env - Template with all configurations

# ===========================================
# APPLICATION
# ===========================================
NODE_ENV=development
APP_NAME=IoT Verify Edge
APP_VERSION=1.0.0
PORT=3000
HOST=0.0.0.0

# ===========================================
# DATABASE - PostgreSQL
# ===========================================
DATABASE_URL=postgresql://iot_user:password@localhost:5432/iot_verify_edge
DATABASE_POOL_MIN=5
DATABASE_POOL_MAX=20
DATABASE_IDLE_TIMEOUT=30000

# ===========================================
# CACHE - Redis
# ===========================================
REDIS_URL=redis://localhost:6379
REDIS_PREFIX=iot:
REDIS_SESSION_TTL=3600

# ===========================================
# AUTHENTICATION
# ===========================================
JWT_SECRET=your-super-secret-key-min-32-chars
JWT_EXPIRES_IN=24h
JWT_REFRESH_EXPIRES_IN=7d

# Session Key Configuration
SESSION_KEY_EXPIRY=3600
SESSION_KEY_GRACE_PERIOD=300
SESSION_KEY_ROTATION_INTERVAL=3600

# ===========================================
# BLOCKCHAIN - Cardano
# ===========================================
CARDANO_NETWORK=preprod
BLOCKFROST_API_KEY=preprod_your_api_key_here
BLOCKFROST_API_URL=https://cardano-preprod.blockfrost.io/api

# Smart Contract Addresses
IDENTITY_REGISTRY_ADDRESS=addr_test1...
SESSION_KEY_REGISTRY_ADDRESS=addr_test1...
HOBAC_CONTROLLER_ADDRESS=addr_test1...

# ===========================================
# ENCRYPTION
# ===========================================
CHACHA20_KEY_SIZE=32
CHACHA20_NONCE_SIZE=12
ED25519_SEED_LENGTH=32

# ===========================================
# EDGE SERVER
# ===========================================
EDGE_TCP_HOST=0.0.0.0
EDGE_TCP_PORT=8080
EDGE_WS_HOST=0.0.0.0
EDGE_WS_PORT=8081
EDGE_MAX_CONNECTIONS=10000
EDGE_TIMEOUT_MS=30000

# ===========================================
# RATE LIMITING
# ===========================================
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100
RATE_LIMIT_DEVICE_WINDOW_MS=1000
RATE_LIMIT_DEVICE_MAX_REQUESTS=10

# ===========================================
# LOGGING
# ===========================================
LOG_LEVEL=info
LOG_FORMAT=json
LOG_FILE=/var/log/iot-verify-edge/app.log

# ===========================================
# MONITORING
# ===========================================
METRICS_ENABLED=true
METRICS_PORT=9090
HEALTH_CHECK_PATH=/health

# ===========================================
# CORS
# ===========================================
CORS_ORIGINS=http://localhost:5173,https://dashboard.example.com
CORS_CREDENTIALS=true

# ===========================================
# EMAIL (Optional - for alerts)
# ===========================================
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=noreply@example.com
SMTP_PASSWORD=smtp_password
SMTP_FROM=IoT Verify Edge <noreply@example.com>
```

### 5.2 Configuration Files

**PostgreSQL (`postgresql.conf` optimizations):**

```ini
# Memory
shared_buffers = 4GB
effective_cache_size = 12GB
work_mem = 64MB
maintenance_work_mem = 512MB

# Connections
max_connections = 200
superuser_reserved_connections = 3

# Write Ahead Log
wal_level = replica
max_wal_senders = 3
wal_keep_size = 1GB

# Query Planning
random_page_cost = 1.1
effective_io_concurrency = 200
default_statistics_target = 100

# Logging
log_destination = 'csvlog'
logging_collector = on
log_directory = 'pg_log'
log_filename = 'postgresql-%Y-%m-%d_%H%M%S.log'
log_min_duration_statement = 1000

# TimescaleDB (if using)
shared_preload_libraries = 'timescaledb'
timescaledb.max_background_workers = 8
```

**Redis (`redis.conf` optimizations):**

```ini
# Network
bind 0.0.0.0
port 6379
protected-mode yes
requirepass your_redis_password

# Memory
maxmemory 2gb
maxmemory-policy allkeys-lru

# Persistence
save 900 1
save 300 10
save 60 10000
appendonly yes
appendfsync everysec

# Connections
maxclients 10000
tcp-keepalive 300
timeout 0

# Performance
tcp-backlog 511
```

### 5.3 Nginx Configuration

```nginx
# /etc/nginx/sites-available/iot-verify-edge

upstream backend {
    least_conn;
    server 127.0.0.1:3000 weight=1;
    server 127.0.0.1:3001 weight=1;
    keepalive 32;
}

upstream edge_websocket {
    ip_hash;
    server 127.0.0.1:8081;
}

server {
    listen 80;
    server_name api.iotverify.example.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.iotverify.example.com;

    # SSL Configuration
    ssl_certificate /etc/letsencrypt/live/api.iotverify.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.iotverify.example.com/privkey.pem;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 1d;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256;
    ssl_prefer_server_ciphers off;

    # Security Headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Strict-Transport-Security "max-age=31536000" always;

    # API Routes
    location /api/ {
        proxy_pass http://backend/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Connection "";
        
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # WebSocket Routes
    location /ws/ {
        proxy_pass http://edge_websocket/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 86400s;
    }

    # Health Check
    location /health {
        proxy_pass http://backend/health;
        access_log off;
    }
}

# Web Dashboard
server {
    listen 443 ssl http2;
    server_name dashboard.iotverify.example.com;

    ssl_certificate /etc/letsencrypt/live/dashboard.iotverify.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/dashboard.iotverify.example.com/privkey.pem;

    root /var/www/iot-dashboard;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

---

## 6. Cài đặt Production

### 6.1 Chuẩn bị Server

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install essential packages
sudo apt install -y \
    nginx \
    certbot \
    python3-certbot-nginx \
    fail2ban \
    ufw \
    htop \
    iotop

# Configure firewall
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp      # SSH
sudo ufw allow 80/tcp      # HTTP
sudo ufw allow 443/tcp     # HTTPS
sudo ufw allow 8080/tcp    # Edge TCP (if external)
sudo ufw allow 8081/tcp    # Edge WebSocket (if external)
sudo ufw enable

# Configure fail2ban
sudo cp /etc/fail2ban/jail.conf /etc/fail2ban/jail.local
sudo systemctl enable fail2ban
sudo systemctl start fail2ban
```

### 6.2 SSL Certificates

```bash
# Install Let's Encrypt certificates
sudo certbot --nginx -d api.iotverify.example.com
sudo certbot --nginx -d dashboard.iotverify.example.com

# Auto-renewal (crontab)
sudo crontab -e
# Add: 0 0 * * * /usr/bin/certbot renew --quiet
```

### 6.3 Docker Compose - Production

```yaml
# docker-compose.prod.yml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    container_name: iot-postgres-prod
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    networks:
      - internal
    deploy:
      resources:
        limits:
          cpus: '2'
          memory: 4G

  redis:
    image: redis:7-alpine
    container_name: iot-redis-prod
    restart: unless-stopped
    command: redis-server --requirepass ${REDIS_PASSWORD} --appendonly yes
    volumes:
      - redis_data:/data
    networks:
      - internal
    deploy:
      resources:
        limits:
          cpus: '1'
          memory: 2G

  backend:
    image: iot-verify-edge/backend:${VERSION:-latest}
    container_name: iot-backend-prod
    restart: unless-stopped
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}
      REDIS_URL: redis://:${REDIS_PASSWORD}@redis:6379
    ports:
      - "127.0.0.1:3000:3000"
    depends_on:
      - postgres
      - redis
    networks:
      - internal
      - external
    deploy:
      replicas: 2
      resources:
        limits:
          cpus: '2'
          memory: 2G
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3

  edge-server:
    image: iot-verify-edge/edge-server:${VERSION:-latest}
    container_name: iot-edge-server-prod
    restart: unless-stopped
    environment:
      BACKEND_URL: http://backend:3000
      RUST_LOG: info
    ports:
      - "8080:8080"
      - "8081:8081"
    depends_on:
      - backend
    networks:
      - internal
      - external
    deploy:
      replicas: 2
      resources:
        limits:
          cpus: '2'
          memory: 2G

volumes:
  postgres_data:
  redis_data:

networks:
  internal:
    driver: bridge
  external:
    driver: bridge
```

### 6.4 Systemd Service Files

**Backend Service:**

```ini
# /etc/systemd/system/iot-backend.service
[Unit]
Description=IoT Verify Edge Backend
After=network.target postgresql.service redis.service

[Service]
Type=simple
User=iot
Group=iot
WorkingDirectory=/opt/iot-verify-edge
ExecStart=/usr/bin/node dist/index.js
Restart=on-failure
RestartSec=10
StandardOutput=syslog
StandardError=syslog
SyslogIdentifier=iot-backend
Environment=NODE_ENV=production
EnvironmentFile=/opt/iot-verify-edge/.env

[Install]
WantedBy=multi-user.target
```

**Edge Server Service:**

```ini
# /etc/systemd/system/iot-edge-server.service
[Unit]
Description=IoT Verify Edge Server (Rust)
After=network.target

[Service]
Type=simple
User=iot
Group=iot
WorkingDirectory=/opt/iot-edge-server
ExecStart=/opt/iot-edge-server/edge-server
Restart=on-failure
RestartSec=10
StandardOutput=syslog
StandardError=syslog
SyslogIdentifier=iot-edge-server
EnvironmentFile=/opt/iot-edge-server/.env

# Security hardening
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/log/iot-edge-server

[Install]
WantedBy=multi-user.target
```

### 6.5 Deployment Script

```bash
#!/bin/bash
# deploy.sh - Production deployment script

set -e

VERSION=${1:-latest}
DEPLOY_DIR=/opt/iot-verify-edge

echo "=== IoT Verify Edge Deployment v${VERSION} ==="

# Pull latest images
echo "Pulling Docker images..."
docker compose -f docker-compose.prod.yml pull

# Database backup
echo "Backing up database..."
docker exec iot-postgres-prod pg_dump -U iot_user iot_verify_edge | gzip > /backups/db_$(date +%Y%m%d_%H%M%S).sql.gz

# Run migrations
echo "Running database migrations..."
docker compose -f docker-compose.prod.yml exec backend npm run db:migrate

# Deploy new version
echo "Deploying new version..."
docker compose -f docker-compose.prod.yml up -d --no-deps backend edge-server

# Wait for health checks
echo "Waiting for health checks..."
sleep 30

# Verify deployment
if curl -f http://localhost:3000/health > /dev/null 2>&1; then
    echo "✅ Backend is healthy"
else
    echo "❌ Backend health check failed"
    docker compose -f docker-compose.prod.yml logs --tail=100 backend
    exit 1
fi

# Cleanup old images
echo "Cleaning up old images..."
docker image prune -f

echo "=== Deployment complete ==="
```

---

## 7. Cấu hình Cardano Node

### 7.1 Option A: Blockfrost (Recommended)

```bash
# 1. Sign up at https://blockfrost.io
# 2. Create a project for Preprod network
# 3. Get your API key

# Add to .env
CARDANO_NETWORK=preprod
BLOCKFROST_API_KEY=preprod_your_api_key_here
BLOCKFROST_API_URL=https://cardano-preprod.blockfrost.io/api
```

### 7.2 Option B: Self-hosted Cardano Node

```bash
# Download Cardano Node
curl -L https://github.com/IntersectMBO/cardano-node/releases/download/8.7.3/cardano-node-8.7.3-linux.tar.gz -o cardano-node.tar.gz
tar -xzf cardano-node.tar.gz
sudo mv cardano-node /usr/local/bin/
sudo mv cardano-cli /usr/local/bin/

# Download configuration files
mkdir -p /opt/cardano/config
cd /opt/cardano/config
curl -O https://book.world.dev.cardano.org/environments/preprod/config.json
curl -O https://book.world.dev.cardano.org/environments/preprod/topology.json
curl -O https://book.world.dev.cardano.org/environments/preprod/byron-genesis.json
curl -O https://book.world.dev.cardano.org/environments/preprod/shelley-genesis.json
curl -O https://book.world.dev.cardano.org/environments/preprod/alonzo-genesis.json
curl -O https://book.world.dev.cardano.org/environments/preprod/conway-genesis.json

# Create systemd service
sudo tee /etc/systemd/system/cardano-node.service << 'EOF'
[Unit]
Description=Cardano Node
After=network.target

[Service]
Type=simple
User=cardano
ExecStart=/usr/local/bin/cardano-node run \
    --topology /opt/cardano/config/topology.json \
    --database-path /opt/cardano/db \
    --socket-path /opt/cardano/node.socket \
    --config /opt/cardano/config/config.json \
    --port 3001
Restart=on-failure

[Install]
WantedBy=multi-user.target
EOF

# Start node
sudo systemctl enable cardano-node
sudo systemctl start cardano-node

# Check sync status
cardano-cli query tip --testnet-magic 1
```

### 7.3 Deploy Smart Contracts

```bash
# Build contracts with Aiken
cd smartcontract
aiken build

# Deploy Identity Registry
cardano-cli transaction build \
    --testnet-magic 1 \
    --tx-in $TXIN \
    --tx-out $SCRIPT_ADDRESS+2000000 \
    --tx-out-reference-script-file ./build/identity_registry.plutus \
    --change-address $WALLET_ADDRESS \
    --out-file tx.raw

cardano-cli transaction sign \
    --tx-body-file tx.raw \
    --signing-key-file payment.skey \
    --testnet-magic 1 \
    --out-file tx.signed

cardano-cli transaction submit \
    --testnet-magic 1 \
    --tx-file tx.signed

# Note the script address for .env
echo "IDENTITY_REGISTRY_ADDRESS=addr_test1..."
```

---

## 8. Cấu hình thiết bị IoT

### 8.1 ESP32 Configuration

```cpp
// esp32_config.h

// WiFi Configuration
#define WIFI_SSID "IoT_Network"
#define WIFI_PASSWORD "secure_password"

// Edge Server Configuration
#define EDGE_SERVER_HOST "192.168.1.100"
#define EDGE_SERVER_TCP_PORT 8080
#define EDGE_SERVER_WS_PORT 8081

// Device Identity
#define DEVICE_UID "device-esp32-001"

// Crypto Configuration
#define SESSION_KEY_SIZE 32
#define NONCE_SIZE 12
#define TAG_SIZE 16

// Timing
#define HEARTBEAT_INTERVAL_MS 30000
#define RECONNECT_DELAY_MS 5000
#define SESSION_REFRESH_BEFORE_EXPIRY_MS 300000
```

### 8.2 Raspberry Pi Setup

```bash
# Install dependencies
sudo apt update
sudo apt install -y python3-pip libssl-dev

# Install Python SDK
pip3 install iot-verify-edge-sdk

# Create configuration
cat > /etc/iot-device/config.yaml << 'EOF'
device:
  uid: "device-rpi-001"
  type: "gateway"

edge_server:
  host: "192.168.1.100"
  tcp_port: 8080
  ws_port: 8081

security:
  key_storage: "/etc/iot-device/keys"
  session_refresh_before_expiry: 300

logging:
  level: INFO
  file: "/var/log/iot-device/device.log"
EOF

# Create systemd service
sudo tee /etc/systemd/system/iot-device.service << 'EOF'
[Unit]
Description=IoT Device Agent
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=iot
ExecStart=/usr/bin/python3 -m iot_verify_edge_sdk
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF

# Start service
sudo systemctl enable iot-device
sudo systemctl start iot-device
```

---

## 9. Verification & Health Check

### 9.1 Service Health Checks

```bash
#!/bin/bash
# health_check.sh

echo "=== IoT Verify Edge Health Check ==="

# Backend API
echo -n "Backend API: "
if curl -sf http://localhost:3000/health > /dev/null; then
    echo "✅ OK"
else
    echo "❌ FAIL"
fi

# PostgreSQL
echo -n "PostgreSQL: "
if pg_isready -h localhost -p 5432 -U iot_user > /dev/null 2>&1; then
    echo "✅ OK"
else
    echo "❌ FAIL"
fi

# Redis
echo -n "Redis: "
if redis-cli ping > /dev/null 2>&1; then
    echo "✅ OK"
else
    echo "❌ FAIL"
fi

# Edge Server TCP
echo -n "Edge Server (TCP): "
if nc -z localhost 8080 2>/dev/null; then
    echo "✅ OK"
else
    echo "❌ FAIL"
fi

# Edge Server WebSocket
echo -n "Edge Server (WS): "
if nc -z localhost 8081 2>/dev/null; then
    echo "✅ OK"
else
    echo "❌ FAIL"
fi

# Cardano/Blockfrost
echo -n "Blockchain (Blockfrost): "
if curl -sf -H "project_id: ${BLOCKFROST_API_KEY}" https://cardano-preprod.blockfrost.io/api/v0/health > /dev/null; then
    echo "✅ OK"
else
    echo "❌ FAIL"
fi

echo ""
echo "=== Check Complete ==="
```

### 9.2 Verification Tests

```bash
# Test 1: API Authentication
echo "Test 1: API Authentication"
TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"admin@example.com","password":"admin123"}' | jq -r '.data.accessToken')

if [ "$TOKEN" != "null" ]; then
    echo "✅ Login successful"
else
    echo "❌ Login failed"
fi

# Test 2: Device Registration
echo "Test 2: Device Registration"
DEVICE=$(curl -s -X POST http://localhost:3000/api/v1/devices \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
        "deviceUid": "test-device-001",
        "name": "Test Device",
        "publicKey": "'$(openssl rand -hex 32)'"
    }')

if echo "$DEVICE" | jq -e '.success' > /dev/null; then
    echo "✅ Device registration successful"
    DEVICE_ID=$(echo "$DEVICE" | jq -r '.data.id')
else
    echo "❌ Device registration failed"
fi

# Test 3: Edge Server Connection
echo "Test 3: Edge Server TCP Connection"
echo '{"type":"HELLO"}' | nc -w 5 localhost 8080 | head -1

# Test 4: Database Query
echo "Test 4: Database Query"
DEVICE_COUNT=$(docker exec iot-postgres-prod psql -U iot_user -d iot_verify_edge -t -c "SELECT COUNT(*) FROM devices;")
echo "Total devices: $DEVICE_COUNT"

echo ""
echo "=== Verification Complete ==="
```

### 9.3 Monitoring Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Basic health check |
| `/health/ready` | GET | Readiness probe |
| `/health/live` | GET | Liveness probe |
| `/metrics` | GET | Prometheus metrics |

```bash
# Health check response
curl http://localhost:3000/health
{
  "status": "healthy",
  "version": "1.0.0",
  "timestamp": "2024-01-22T10:00:00Z",
  "services": {
    "database": "connected",
    "redis": "connected",
    "blockchain": "connected"
  }
}
```

---

## 10. Troubleshooting

### 10.1 Common Issues

#### Issue: Database Connection Failed

```bash
# Symptoms
Error: Connection refused to PostgreSQL

# Diagnosis
docker logs iot-postgres
pg_isready -h localhost -p 5432

# Solutions
1. Check if PostgreSQL is running:
   docker compose ps postgres
   
2. Check credentials in .env:
   DATABASE_URL=postgresql://user:pass@host:5432/db
   
3. Check network:
   docker network inspect iot-network
   
4. Restart service:
   docker compose restart postgres
```

#### Issue: Redis Connection Timeout

```bash
# Symptoms
Error: Redis connection timed out

# Diagnosis
redis-cli -h localhost ping
docker logs iot-redis

# Solutions
1. Check Redis is running:
   docker compose ps redis
   
2. Check Redis password:
   redis-cli -a your_password ping
   
3. Check memory:
   redis-cli info memory
   
4. Clear cache if needed:
   redis-cli FLUSHALL
```

#### Issue: Edge Server Not Accepting Connections

```bash
# Symptoms
Connection refused on port 8080/8081

# Diagnosis
netstat -tlnp | grep 808
docker logs iot-edge-server

# Solutions
1. Check if port is in use:
   lsof -i :8080
   
2. Check firewall:
   sudo ufw status
   
3. Check Edge Server logs:
   docker compose logs edge-server
   
4. Restart Edge Server:
   docker compose restart edge-server
```

#### Issue: Device Authentication Failed

```bash
# Symptoms
Error: Invalid signature or Session expired

# Diagnosis
Check device logs
Check server logs

# Solutions
1. Verify device clock is synchronized:
   date; # on device and server
   
2. Check session key expiry:
   - Default: 1 hour
   - Grace period: 5 minutes
   
3. Re-register device if keys are compromised:
   curl -X DELETE /api/v1/devices/{id}
   # Then register again
   
4. Check ChaCha20 key derivation:
   - Ensure same master key on both ends
```

#### Issue: Blockchain Transaction Failed

```bash
# Symptoms
Error: Transaction submission failed

# Diagnosis
cardano-cli query tip --testnet-magic 1
curl -H "project_id: ${API_KEY}" https://cardano-preprod.blockfrost.io/api/v0/health

# Solutions
1. Check Blockfrost API key:
   - Verify key is for correct network
   - Check rate limits
   
2. Check wallet balance:
   - Need minimum ADA for transaction
   
3. Check network congestion:
   - Retry with higher fees
   
4. Check transaction validity:
   - Ensure UTXOs are not spent
```

### 10.2 Log Locations

| Component | Log Location |
|-----------|-------------|
| Backend API | `/var/log/iot-verify-edge/app.log` |
| Edge Server | `/var/log/iot-edge-server/server.log` |
| PostgreSQL | Docker: `docker logs iot-postgres` |
| Redis | Docker: `docker logs iot-redis` |
| Nginx | `/var/log/nginx/access.log`, `/var/log/nginx/error.log` |
| System | `journalctl -u iot-backend` |

### 10.3 Debug Mode

```bash
# Enable debug logging
# .env
LOG_LEVEL=debug
RUST_LOG=debug

# Restart services
docker compose restart backend edge-server

# Tail logs
docker compose logs -f --tail=100
```

### 10.4 Support Contacts

| Issue Type | Contact |
|------------|---------|
| Security vulnerabilities | security@iotverify.example.com |
| Production incidents | ops@iotverify.example.com |
| Technical support | support@iotverify.example.com |
| Documentation issues | docs@iotverify.example.com |

---

## Phụ lục

### A. Quick Reference

```bash
# Development
npm run dev:backend          # Start backend
npm run dev:web              # Start web dashboard
cargo run                    # Start edge server (Rust)

# Docker
docker compose up -d         # Start all services
docker compose down          # Stop all services
docker compose logs -f       # View logs
docker compose ps            # List services

# Database
npm run db:migrate           # Run migrations
npm run db:seed              # Seed data
npm run db:reset             # Reset database

# Testing
npm run test                 # Run all tests
npm run test:unit            # Run unit tests
npm run test:integration     # Run integration tests

# Production
./scripts/deploy.sh v1.0.0   # Deploy version
./scripts/backup.sh          # Backup database
./scripts/health_check.sh    # Check health
```

### B. Port Reference

| Port | Service | Protocol |
|------|---------|----------|
| 3000 | Backend API | HTTP |
| 5173 | Web Dashboard (dev) | HTTP |
| 8080 | Edge Server | TCP |
| 8081 | Edge Server | WebSocket |
| 5432 | PostgreSQL | TCP |
| 6379 | Redis | TCP |
| 9090 | Prometheus Metrics | HTTP |
| 80/443 | Nginx | HTTP/HTTPS |

### C. Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0.0 | 2024-01-22 | DevOps Team | Initial release |

---

*Tài liệu này được kiểm soát phiên bản và cập nhật định kỳ.*
