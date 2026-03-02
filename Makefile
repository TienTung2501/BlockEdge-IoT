.PHONY: help build up down restart logs clean dev prod test docs

# Default target
help:
	@echo "IoT Verify Edge - Docker Commands"
	@echo ""
	@echo "Usage:"
	@echo "  make build         - Build all Docker images"
	@echo "  make up            - Start all services"
	@echo "  make down          - Stop all services"
	@echo "  make restart       - Restart all services"
	@echo "  make logs          - View logs from all services"
	@echo "  make clean         - Remove all containers, images, and volumes"
	@echo ""
	@echo "Development:"
	@echo "  make dev           - Start services in development mode"
	@echo "  make dev-backend   - Start only backend in dev mode"
	@echo "  make dev-edge      - Start only edge server in dev mode"
	@echo ""
	@echo "Production:"
	@echo "  make prod          - Start all services in production mode"
	@echo "  make prod-monitor  - Start with monitoring stack"
	@echo ""
	@echo "Database:"
	@echo "  make db-migrate    - Run database migrations"
	@echo "  make db-seed       - Seed database with test data"
	@echo "  make db-reset      - Reset database"
	@echo ""
	@echo "Utilities:"
	@echo "  make shell-backend - Open shell in backend container"
	@echo "  make shell-edge    - Open shell in edge server container"
	@echo "  make test          - Run all tests"
	@echo "  make docs          - Generate documentation"

# ==========================================
# Build Commands
# ==========================================

build:
	docker-compose build

build-no-cache:
	docker-compose build --no-cache

# ==========================================
# Service Commands
# ==========================================

up:
	docker-compose up -d

down:
	docker-compose down

restart:
	docker-compose restart

logs:
	docker-compose logs -f

logs-backend:
	docker-compose logs -f backend

logs-edge:
	docker-compose logs -f edge-server

# ==========================================
# Development Mode
# ==========================================

dev:
	docker-compose -f docker-compose.yml -f docker-compose.dev.yml up -d

dev-backend:
	cd backend && npm run dev

dev-edge:
	cd edge-server && cargo run

dev-web:
	cd web-dashboard && npm run dev

# ==========================================
# Production Mode
# ==========================================

prod:
	docker-compose -f docker-compose.yml up -d --build

prod-monitor:
	docker-compose --profile monitoring up -d --build

prod-blockchain:
	docker-compose --profile blockchain up -d --build

prod-all:
	docker-compose --profile monitoring --profile blockchain up -d --build

# ==========================================
# Database Commands
# ==========================================

db-migrate:
	docker-compose exec backend npx prisma migrate deploy

db-seed:
	docker-compose exec backend npx prisma db seed

db-reset:
	docker-compose exec backend npx prisma migrate reset --force

db-studio:
	docker-compose exec backend npx prisma studio

# ==========================================
# Shell Access
# ==========================================

shell-backend:
	docker-compose exec backend sh

shell-edge:
	docker-compose exec edge-server sh

shell-postgres:
	docker-compose exec postgres psql -U iot_user -d iot_verify

shell-redis:
	docker-compose exec redis redis-cli -a redis_password

# ==========================================
# Testing
# ==========================================

test:
	@echo "Running backend tests..."
	cd backend && npm test
	@echo "Running edge server tests..."
	cd edge-server && cargo test
	@echo "Running web dashboard tests..."
	cd web-dashboard && npm test

test-backend:
	cd backend && npm test

test-edge:
	cd edge-server && cargo test

test-web:
	cd web-dashboard && npm test

test-integration:
	docker-compose -f docker-compose.yml -f docker-compose.test.yml up --abort-on-container-exit --exit-code-from test-runner

# ==========================================
# Cleanup Commands
# ==========================================

clean:
	docker-compose down -v --rmi all --remove-orphans

clean-volumes:
	docker-compose down -v

clean-images:
	docker-compose down --rmi all

prune:
	docker system prune -af
	docker volume prune -f

# ==========================================
# Utilities
# ==========================================

status:
	docker-compose ps

health:
	@echo "Checking service health..."
	@curl -s http://localhost:3000/health || echo "Backend: DOWN"
	@curl -s http://localhost:8080/health || echo "Edge Server: DOWN"
	@curl -s http://localhost:80/health || echo "Web Dashboard: DOWN"

docs:
	@echo "Generating API documentation..."
	cd backend && npm run docs

# ==========================================
# Initial Setup
# ==========================================

init:
	@echo "Initializing IoT Verify Edge..."
	cp .env.example .env
	@echo "Please edit .env file with your configuration"
	@echo "Then run: make build && make up"

setup: init build
	docker-compose up -d postgres redis
	@echo "Waiting for database..."
	sleep 10
	docker-compose up -d backend
	sleep 5
	$(MAKE) db-migrate
	$(MAKE) db-seed
	docker-compose up -d
	@echo "Setup complete! Access the dashboard at http://localhost"
