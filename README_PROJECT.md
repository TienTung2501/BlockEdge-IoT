# IoT Verify Edge

## 🔐 Hệ thống xác thực và ủy quyền bảo mật cho thiết bị IoT

Một giải pháp bảo mật toàn diện cho hệ sinh thái IoT, sử dụng mã hóa **ChaCha20-Poly1305**, xác thực danh tính dựa trên **Cardano Blockchain**, và kiểm soát truy cập phân cấp **HoBAC (Hierarchy of Block-based Access Control)**.

![Architecture](docs/images/architecture.png)

---

## 📋 Mục lục

- [Tổng quan](#-tổng-quan)
- [Kiến trúc hệ thống](#-kiến-trúc-hệ-thống)
- [Tính năng chính](#-tính-năng-chính)
- [Yêu cầu hệ thống](#-yêu-cầu-hệ-thống)
- [Cài đặt nhanh](#-cài-đặt-nhanh)
- [Cấu trúc dự án](#-cấu-trúc-dự-án)
- [Hướng dẫn phát triển](#-hướng-dẫn-phát-triển)
- [API Reference](#-api-reference)
- [Triển khai](#-triển-khai)
- [Đóng góp](#-đóng-góp)
- [Giấy phép](#-giấy-phép)

---

## 🌟 Tổng quan

**IoT Verify Edge** là một framework bảo mật được thiết kế để giải quyết các thách thức xác thực và ủy quyền trong hệ sinh thái IoT:

### Vấn đề

- Thiết bị IoT có tài nguyên hạn chế (CPU, RAM, năng lượng)
- Giao tiếp không an toàn giữa thiết bị và server
- Khó quản lý danh tính thiết bị ở quy mô lớn
- Kiểm soát truy cập phức tạp trong môi trường phân tán

### Giải pháp

| Thành phần | Công nghệ | Mục đích |
|------------|-----------|----------|
| **Mã hóa** | ChaCha20-Poly1305 | Mã hóa nhẹ, phù hợp thiết bị IoT |
| **Danh tính** | Cardano Blockchain | Danh tính phi tập trung, không thể giả mạo |
| **Kiểm soát truy cập** | HoBAC | Phân cấp quyền linh hoạt, dễ mở rộng |
| **Session Key** | Ed25519 + Key Rotation | Bảo mật phiên làm việc |

---

## 🏗 Kiến trúc hệ thống

```
┌─────────────────────────────────────────────────────────────────────┐
│                          Cardano Blockchain                          │
│  ┌─────────────────┐ ┌──────────────────┐ ┌─────────────────────┐   │
│  │ Identity        │ │ Session Key      │ │ HoBAC Controller    │   │
│  │ Registry        │ │ Registry         │ │ Smart Contract      │   │
│  └─────────────────┘ └──────────────────┘ └─────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ Blockfrost API
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         Backend Server (Node.js)                     │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌────────────┐  │
│  │ Auth Service │ │ Device Mgmt  │ │ Policy Engine│ │ WebSocket  │  │
│  └──────────────┘ └──────────────┘ └──────────────┘ └────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
                │                                              │
                │ REST API                                     │ Socket.io
                ▼                                              ▼
┌───────────────────────────┐                  ┌───────────────────────┐
│    Edge Server (Rust)     │                  │   Web Dashboard       │
│  ┌──────────────────────┐ │                  │   (React + Vite)      │
│  │ ChaCha20-Poly1305    │ │                  │                       │
│  │ Session Management   │ │                  │   Mobile App          │
│  │ CoAP/MQTT Gateway    │ │                  │   (React Native)      │
│  └──────────────────────┘ │                  │                       │
└───────────────────────────┘                  └───────────────────────┘
                │
                │ Encrypted Channel
                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         IoT Devices                                  │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌────────────┐  │
│  │ ESP32/ESP8266│ │ Raspberry Pi │ │ Arduino      │ │ Sensors    │  │
│  └──────────────┘ └──────────────┘ └──────────────┘ └────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## ✨ Tính năng chính

### 🔒 Bảo mật

- **End-to-End Encryption**: ChaCha20-Poly1305 AEAD cipher
- **Perfect Forward Secrecy**: Session key rotation mỗi giờ
- **Zero-Knowledge Proof**: Xác thực không tiết lộ bí mật
- **Tamper-Proof Identity**: Danh tính lưu trữ trên blockchain

### 🎛 Quản lý thiết bị

- Đăng ký và xác thực thiết bị tự động
- Theo dõi trạng thái real-time
- Cập nhật firmware OTA
- QR code pairing

### 📊 Giám sát

- Dashboard trực quan
- Biểu đồ real-time
- Cảnh báo thông minh
- Lịch sử hoạt động

### 🔐 Kiểm soát truy cập (HoBAC)

- Policy-based access control
- Role và permission linh hoạt
- Inheritance và delegation
- Audit trail đầy đủ

---

## 💻 Yêu cầu hệ thống

### Development

| Thành phần | Phiên bản tối thiểu |
|------------|---------------------|
| Node.js | 18.x hoặc cao hơn |
| Rust | 1.70 hoặc cao hơn |
| Docker | 24.x hoặc cao hơn |
| Docker Compose | 2.x hoặc cao hơn |

### IoT Devices

| Thiết bị | RAM tối thiểu |
|----------|---------------|
| ESP32 | 520KB |
| ESP8266 | 80KB |
| Raspberry Pi | 512MB |

---

## 🚀 Cài đặt nhanh

### Sử dụng Docker (Khuyến nghị)

```bash
# 1. Clone repository
git clone https://github.com/your-org/iot-verify-edge.git
cd iot-verify-edge

# 2. Copy file cấu hình
cp .env.example .env

# 3. Chỉnh sửa file .env với các giá trị của bạn
nano .env

# 4. Khởi động tất cả services
make setup

# 5. Truy cập dashboard
open http://localhost
```

### Cài đặt thủ công

```bash
# Backend
cd backend
npm install
npx prisma migrate dev
npm run dev

# Edge Server
cd edge-server
cargo run

# Web Dashboard
cd web-dashboard
npm install
npm run dev
```

---

## 📁 Cấu trúc dự án

```
iot-verify-edge/
├── 📁 backend/              # Backend API (Node.js + Express)
│   ├── src/
│   │   ├── controllers/     # Request handlers
│   │   ├── services/        # Business logic
│   │   ├── models/          # Database models
│   │   ├── middleware/      # Auth, validation
│   │   └── utils/           # Helper functions
│   └── prisma/              # Database schema
│
├── 📁 edge-server/          # Edge Server (Rust)
│   ├── src/
│   │   ├── crypto/          # ChaCha20, session keys
│   │   ├── protocol/        # MQTT, CoAP handlers
│   │   └── session/         # Session management
│   └── Cargo.toml
│
├── 📁 iot-firmware/         # Firmware cho thiết bị IoT
│   ├── esp32/               # ESP32 (C/C++)
│   ├── esp8266/             # ESP8266 (C/C++)
│   ├── micropython/         # MicroPython
│   └── arduino/             # Arduino
│
├── 📁 smartcontract/        # Aiken smart contracts
│   └── validators/
│       ├── identity_registry.ak
│       ├── session_key_registry.ak
│       └── hobac_controller.ak
│
├── 📁 web-dashboard/        # Web Dashboard (React + Vite)
│   ├── src/
│   │   ├── components/      # UI components
│   │   ├── pages/           # Route pages
│   │   ├── lib/             # API, WebSocket
│   │   └── stores/          # Zustand stores
│   └── vite.config.ts
│
├── 📁 mobile-app/           # Mobile App (React Native)
│   ├── app/                 # Expo Router pages
│   ├── components/          # Shared components
│   ├── stores/              # Zustand stores
│   └── lib/                 # Utilities
│
├── 📁 docs/                 # Documentation
├── 📁 monitoring/           # Prometheus + Grafana
├── docker-compose.yml       # Docker orchestration
├── Makefile                 # Build commands
└── README.md
```

---

## 🛠 Hướng dẫn phát triển

### Backend Development

```bash
cd backend

# Cài đặt dependencies
npm install

# Chạy migrations
npx prisma migrate dev

# Seed database
npx prisma db seed

# Chạy development server
npm run dev

# Chạy tests
npm test
```

### Edge Server Development

```bash
cd edge-server

# Build
cargo build

# Run với debug logs
RUST_LOG=debug cargo run

# Run tests
cargo test

# Build release
cargo build --release
```

### Web Dashboard Development

```bash
cd web-dashboard

# Cài đặt dependencies
npm install

# Chạy development server
npm run dev

# Build production
npm run build

# Preview production build
npm run preview
```

### Mobile App Development

```bash
cd mobile-app

# Cài đặt dependencies
npm install

# Chạy Expo dev server
npx expo start

# Build Android APK
npx expo build:android

# Build iOS IPA
npx expo build:ios
```

---

## 📚 API Reference

Xem chi tiết tại [docs/API.md](docs/API.md)

### Authentication

```
POST /api/auth/register     # Đăng ký user mới
POST /api/auth/login        # Đăng nhập
POST /api/auth/refresh      # Refresh token
POST /api/auth/logout       # Đăng xuất
```

### Devices

```
GET    /api/devices         # Danh sách thiết bị
POST   /api/devices         # Đăng ký thiết bị mới
GET    /api/devices/:id     # Chi tiết thiết bị
PUT    /api/devices/:id     # Cập nhật thiết bị
DELETE /api/devices/:id     # Xóa thiết bị
POST   /api/devices/:id/command  # Gửi lệnh
```

### Edge Servers

```
GET    /api/edge-servers    # Danh sách edge servers
POST   /api/edge-servers    # Đăng ký edge server
GET    /api/edge-servers/:id/metrics  # Metrics
```

### Policies (HoBAC)

```
GET    /api/policies        # Danh sách policies
POST   /api/policies        # Tạo policy mới
PUT    /api/policies/:id    # Cập nhật policy
DELETE /api/policies/:id    # Xóa policy
POST   /api/policies/evaluate  # Đánh giá quyền truy cập
```

---

## 🚀 Triển khai

### Docker Production

```bash
# Build và chạy tất cả services
make prod

# Với monitoring stack
make prod-monitor

# Với Cardano node
make prod-blockchain

# Tất cả
make prod-all
```

### Kubernetes

```bash
# Apply configurations
kubectl apply -f k8s/

# Check status
kubectl get pods -n iot-verify
```

Xem chi tiết tại [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

---

## 🔧 Cấu hình

### Biến môi trường quan trọng

| Biến | Mô tả | Mặc định |
|------|-------|----------|
| `DATABASE_URL` | PostgreSQL connection string | - |
| `REDIS_URL` | Redis connection string | - |
| `JWT_SECRET` | JWT signing secret | - |
| `CARDANO_NETWORK` | Cardano network (preview/mainnet) | preview |
| `BLOCKFROST_PROJECT_ID` | Blockfrost API key | - |

---

## 🧪 Testing

```bash
# Run all tests
make test

# Backend tests
make test-backend

# Edge server tests
make test-edge

# Integration tests
make test-integration
```

---

## 📊 Monitoring

Dashboard Grafana có sẵn tại `http://localhost:3001` khi chạy với monitoring profile.

### Metrics có sẵn

- **System**: CPU, Memory, Disk usage
- **Backend**: Request rate, latency, errors
- **Edge Server**: Connections, sessions, throughput
- **Devices**: Online count, message rate

---

## 🤝 Đóng góp

Chúng tôi hoan nghênh mọi đóng góp! Xem [CONTRIBUTING.md](CONTRIBUTING.md) để biết cách tham gia.

1. Fork repository
2. Tạo branch mới (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Mở Pull Request

---

## 📄 Giấy phép

Dự án này được phân phối dưới giấy phép MIT. Xem file [LICENSE](LICENSE) để biết thêm chi tiết.

---

## 📞 Liên hệ

- **Website**: [iot-verify-edge.io](https://iot-verify-edge.io)
- **Email**: support@iot-verify-edge.io
- **Discord**: [Tham gia cộng đồng](https://discord.gg/iot-verify)

---

<p align="center">
  Made with ❤️ for the IoT Community
</p>
