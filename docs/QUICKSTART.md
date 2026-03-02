# Quick Start Guide

Hướng dẫn nhanh để chạy IoT Verify Edge trong 5 phút.

## Prerequisites

- Docker & Docker Compose
- Git

## Step 1: Clone Repository

```bash
git clone https://github.com/your-org/iot-verify-edge.git
cd iot-verify-edge
```

## Step 2: Configure Environment

```bash
# Copy environment file
cp .env.example .env

# (Optional) Edit configuration
# nano .env
```

## Step 3: Start Services

```bash
# Build and start all services
docker-compose up -d

# Wait for services to be ready
sleep 30

# Run database migrations
docker-compose exec backend npx prisma migrate deploy
```

## Step 4: Access Dashboard

Open browser and go to: **http://localhost**

Default credentials:
- Email: `admin@example.com`
- Password: `admin123`

## Step 5: Register a Device

### Using QR Code (Mobile App)

1. Open Mobile App
2. Tap "Scan QR" button
3. Scan device QR code
4. Device will be paired automatically

### Using API

```bash
curl -X POST http://localhost:3000/api/devices \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "name": "Temperature Sensor 1",
    "type": "sensor",
    "publicKey": "YOUR_DEVICE_PUBLIC_KEY"
  }'
```

## Service URLs

| Service | URL |
|---------|-----|
| Web Dashboard | http://localhost |
| Backend API | http://localhost:3000 |
| Edge Server | http://localhost:8080 |
| API Docs | http://localhost:3000/docs |

## Useful Commands

```bash
# View logs
docker-compose logs -f

# Stop services
docker-compose down

# Restart a service
docker-compose restart backend

# Access backend shell
docker-compose exec backend sh
```

## Next Steps

- Read [Architecture Documentation](docs/ARCHITECTURE.md)
- Configure [Edge Server](edge-server/README.md)
- Flash [IoT Firmware](iot-firmware/README.md)
- Setup [Production Deployment](docs/DEPLOYMENT.md)

## Troubleshooting

### Services not starting?

```bash
# Check service status
docker-compose ps

# View logs
docker-compose logs backend
docker-compose logs edge-server
```

### Database connection error?

```bash
# Ensure postgres is ready
docker-compose exec postgres pg_isready

# Re-run migrations
docker-compose exec backend npx prisma migrate deploy
```

### Port already in use?

Edit `.env` file to change ports:

```env
BACKEND_PORT=3001
WEB_DASHBOARD_PORT=8081
```

## Need Help?

- 📖 [Documentation](docs/)
- 💬 [Discord Community](https://discord.gg/iot-verify)
- 🐛 [Report Issues](https://github.com/your-org/iot-verify-edge/issues)
