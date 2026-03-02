# Docker Deployment Guide

Hướng dẫn chi tiết triển khai IoT Verify Edge sử dụng Docker.

## Quick Start

```bash
# 1. Clone và cấu hình
git clone https://github.com/your-org/iot-verify-edge.git
cd iot-verify-edge
cp .env.example .env

# 2. Chỉnh sửa .env với cấu hình của bạn
# Đặc biệt thay đổi các password mặc định!

# 3. Khởi động
make setup
```

## Docker Commands

### Makefile Commands

| Command | Description |
|---------|-------------|
| `make build` | Build tất cả Docker images |
| `make up` | Khởi động tất cả services |
| `make down` | Dừng tất cả services |
| `make restart` | Restart tất cả services |
| `make logs` | Xem logs realtime |
| `make clean` | Xóa tất cả containers, images, volumes |

### Development Mode

```bash
# Khởi động với hot-reload
make dev

# Hoặc chạy từng service riêng
make dev-backend
make dev-edge
make dev-web
```

### Production Mode

```bash
# Basic production
make prod

# Với monitoring (Prometheus + Grafana)
make prod-monitor

# Với Cardano node
make prod-blockchain

# Tất cả
make prod-all
```

## Service Ports

| Service | Port | Protocol |
|---------|------|----------|
| Backend API | 3000 | HTTP |
| Edge Server | 8080 | HTTP |
| Edge CoAP | 5683 | UDP |
| Web Dashboard | 80 | HTTP |
| PostgreSQL | 5432 | TCP |
| Redis | 6379 | TCP |
| Prometheus | 9090 | HTTP |
| Grafana | 3001 | HTTP |

## Database Management

```bash
# Chạy migrations
make db-migrate

# Seed test data
make db-seed

# Reset database
make db-reset

# Open Prisma Studio
make db-studio
```

## Health Checks

```bash
# Kiểm tra tất cả services
make health

# Hoặc kiểm tra từng service
curl http://localhost:3000/health   # Backend
curl http://localhost:8080/health   # Edge Server
curl http://localhost/health        # Web Dashboard
```

## Logs

```bash
# Tất cả services
make logs

# Chỉ backend
make logs-backend

# Chỉ edge server
make logs-edge
```

## Shell Access

```bash
# Backend container
make shell-backend

# Edge server container
make shell-edge

# PostgreSQL
make shell-postgres

# Redis
make shell-redis
```

## Troubleshooting

### Container không khởi động
```bash
docker-compose logs <service-name>
docker-compose ps
```

### Database connection error
```bash
# Đảm bảo postgres đã ready
docker-compose exec postgres pg_isready
```

### Memory issues
```bash
# Kiểm tra resource usage
docker stats
```
