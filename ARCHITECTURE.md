# 🏗️ Kiến Trúc Hệ Thống IoT Hoàn Chỉnh

## Tổng Quan Hệ Thống

Đây là một hệ thống IoT hoàn chỉnh với xác thực blockchain-based và kiểm soát truy cập HoBAC.

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              CARDANO BLOCKCHAIN                                  │
│  ┌────────────────────┐  ┌─────────────────────┐  ┌─────────────────────┐       │
│  │  Identity Registry │  │ Session Key Registry│  │  HoBAC Controller  │       │
│  │     (Aiken)        │  │      (Aiken)        │  │      (Aiken)       │       │
│  └────────────────────┘  └─────────────────────┘  └─────────────────────┘       │
└─────────────────────────────────────────────────────────────────────────────────┘
                                        ▲
                                        │ Lucid Evolution / Cardano API
                                        │
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           BACKEND SERVER (Node.js + PostgreSQL)                  │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐  ┌──────────────┐  │
│  │  REST API      │  │  WebSocket     │  │  Blockchain    │  │  Database    │  │
│  │  (Express)     │  │  Gateway       │  │  Client        │  │  (Prisma)    │  │
│  └────────────────┘  └────────────────┘  └────────────────┘  └──────────────┘  │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐  ┌──────────────┐  │
│  │  Auth Service  │  │  Device Mgmt   │  │  HoBAC Engine  │  │  Logging     │  │
│  └────────────────┘  └────────────────┘  └────────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────┘
                                        ▲
                                        │ REST/WebSocket (HTTPS)
                                        │
┌─────────────────────────────────────────────────────────────────────────────────┐
│                            EDGE SERVER (Rust)                                    │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐  ┌──────────────┐  │
│  │  MQTT Broker   │  │  CoAP Server   │  │  Session Mgmt  │  │  Local Cache │  │
│  └────────────────┘  └────────────────┘  └────────────────┘  └──────────────┘  │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐  ┌──────────────┐  │
│  │  ChaCha20      │  │  Auth Protocol │  │  Device        │  │  Data        │  │
│  │  Crypto        │  │  Handler       │  │  Registry      │  │  Aggregator  │  │
│  └────────────────┘  └────────────────┘  └────────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────┘
                                        ▲
                                        │ MQTT/CoAP (Lightweight Protocols)
                                        │
┌─────────────────────────────────────────────────────────────────────────────────┐
│                            IoT DEVICES (C/MicroPython)                           │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐  ┌──────────────┐  │
│  │  ESP32         │  │  Raspberry Pi  │  │  Arduino       │  │  STM32       │  │
│  │  (C/Arduino)   │  │  (Python)      │  │  (C++)         │  │  (C)         │  │
│  └────────────────┘  └────────────────┘  └────────────────┘  └──────────────┘  │
│                                                                                  │
│  Firmware Features:                                                              │
│  • ChaCha20-Poly1305 Encryption • Session Key Management                        │
│  • Secure Boot • OTA Updates • Sensor Data Collection                           │
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│                          USER APPLICATIONS                                       │
│  ┌────────────────────────────────┐  ┌───────────────────────────────────────┐  │
│  │     WEB DASHBOARD (React)     │  │      MOBILE APP (React Native)        │  │
│  │  ┌──────────┐ ┌──────────┐    │  │  ┌──────────┐ ┌──────────┐            │  │
│  │  │ Device   │ │ Access   │    │  │  │ Device   │ │ Real-time│            │  │
│  │  │ Monitor  │ │ Control  │    │  │  │ Control  │ │ Alerts   │            │  │
│  │  └──────────┘ └──────────┘    │  │  └──────────┘ └──────────┘            │  │
│  │  ┌──────────┐ ┌──────────┐    │  │  ┌──────────┐ ┌──────────┐            │  │
│  │  │ Policy   │ │ Analytics│    │  │  │ QR Code  │ │ Push     │            │  │
│  │  │ Manager  │ │ Dashboard│    │  │  │ Pairing  │ │ Notif    │            │  │
│  │  └──────────┘ └──────────┘    │  │  └──────────┘ └──────────┘            │  │
│  └────────────────────────────────┘  └───────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

## Cấu Trúc Thư Mục Dự Án

```
iot_verify_edge/
├── smartcontract/           # Aiken smart contracts (Cardano)
│   ├── validators/
│   └── plutus.json
│
├── firmware/                # Code nhúng cho thiết bị IoT
│   ├── esp32/              # ESP32 (C/Arduino)
│   ├── raspberry-pi/       # Raspberry Pi (Python)
│   ├── arduino/            # Arduino (C++)
│   └── stm32/              # STM32 (C)
│
├── edge-server/            # Edge Server (Rust)
│   ├── src/
│   ├── Cargo.toml
│   └── config/
│
├── backend/                # Backend Server (Node.js + TypeScript)
│   ├── src/
│   ├── prisma/            # Database schema
│   ├── package.json
│   └── docker-compose.yml
│
├── web-dashboard/         # Web Application (React + TypeScript)
│   ├── src/
│   ├── public/
│   └── package.json
│
├── mobile-app/            # Mobile Application (React Native)
│   ├── src/
│   ├── android/
│   ├── ios/
│   └── package.json
│
├── shared/                # Shared types và utilities
│   ├── types/
│   └── protocols/
│
├── docs/                  # Documentation
│   ├── API.md
│   ├── DEPLOYMENT.md
│   └── PROTOCOLS.md
│
├── docker/                # Docker configurations
│   ├── docker-compose.yml
│   └── Dockerfiles/
│
└── tests/                 # Integration tests
```

## Công Nghệ Sử Dụng

### 1. IoT Firmware
| Platform | Language | Lý do chọn |
|----------|----------|------------|
| ESP32 | C/Arduino | Phổ biến, WiFi tích hợp, hỗ trợ crypto hardware |
| Raspberry Pi | Python | Linh hoạt, dễ phát triển, mạnh mẽ |
| Arduino | C++ | Đơn giản, tiêu thụ ít năng lượng |
| STM32 | C | Hiệu suất cao, real-time |

### 2. Edge Server (Rust)
- **Ngôn ngữ**: Rust
- **Lý do**: 
  - Memory safety without garbage collection
  - Zero-cost abstractions
  - Excellent for embedded/IoT systems
  - High performance for real-time processing
- **Libraries**: tokio (async), rumqttc (MQTT), coap-rs

### 3. Backend Server (Node.js + TypeScript)
- **Framework**: Express.js + TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Real-time**: Socket.io
- **Blockchain**: Lucid Evolution (Cardano)

### 4. Web Dashboard (React)
- **Framework**: React 18 + TypeScript
- **UI Library**: Tailwind CSS + shadcn/ui
- **State**: Zustand
- **Charts**: Recharts
- **Real-time**: Socket.io-client

### 5. Mobile App (React Native)
- **Framework**: React Native + Expo
- **Navigation**: React Navigation
- **State**: Zustand
- **Push Notifications**: Expo Notifications

## Giao Thức Truyền Thông

```
┌─────────────┐    MQTT/CoAP     ┌─────────────┐    HTTPS/WSS    ┌─────────────┐
│   Devices   │ ◄──────────────► │ Edge Server │ ◄─────────────► │   Backend   │
└─────────────┘   (Lightweight)  └─────────────┘   (Secure)      └─────────────┘
                                                                        ▲
                                                                        │ HTTPS/WSS
                                                                        ▼
                                                               ┌─────────────────┐
                                                               │ Web/Mobile Apps │
                                                               └─────────────────┘
```

### Protocol Stack
1. **Device → Edge**: MQTT over TLS / CoAP with DTLS
2. **Edge → Backend**: HTTPS REST API / WebSocket
3. **Backend → Apps**: REST API / WebSocket / GraphQL

## Database Schema (PostgreSQL)

```sql
-- Core entities
Users, Devices, EdgeServers, AccessPolicies, Sessions, AuditLogs

-- Relationships
User --< Device (ownership)
Device --< Session (authentication)
User --< AccessPolicy (authorization)
Device --< SensorData (telemetry)
```

## Security Features

1. **Authentication**: 3-phase protocol with blockchain-anchored identity
2. **Encryption**: ChaCha20-Poly1305 (AEAD)
3. **Access Control**: HoBAC (Higher-order Attribute-Based Access Control)
4. **Audit**: Complete audit trail on blockchain
5. **Secure Boot**: Firmware verification
6. **OTA Updates**: Signed firmware updates
