# Software Design Document (SDD)

## IoT Verify Edge - Hệ thống Xác thực và Ủy quyền Bảo mật cho IoT

| Thông tin tài liệu | |
|-------------------|---|
| **Phiên bản** | 1.0.0 |
| **Ngày tạo** | 2024-01-22 |
| **Cập nhật lần cuối** | 2024-02-05 |
| **Trạng thái** | Approved |
| **Tài liệu liên quan** | BRD v1.0, SRS v1.0, Use Cases v1.0 |

---

## Mục lục

1. [Giới thiệu](#1-giới-thiệu)
2. [Kiến trúc tổng thể](#2-kiến-trúc-tổng-thể)
3. [Module Design](#3-module-design)
4. [Data Flow Design](#4-data-flow-design)
5. [Interface Design](#5-interface-design)
6. [Security Design](#6-security-design)
7. [Quyết định thiết kế](#7-quyết-định-thiết-kế)
8. [Phụ lục](#8-phụ-lục)

---

## 1. Giới thiệu

### 1.1 Mục đích

Tài liệu này mô tả chi tiết thiết kế phần mềm của hệ thống IoT Verify Edge, bao gồm:

- Kiến trúc tổng thể và các layer
- Thiết kế chi tiết từng module
- Luồng dữ liệu giữa các thành phần
- Các quyết định thiết kế quan trọng và lý do

### 1.2 Phạm vi

Tài liệu bao phủ thiết kế của tất cả các thành phần:

| Thành phần | Mô tả | Ngôn ngữ |
|------------|-------|----------|
| Backend Server | API Server chính | Node.js/TypeScript |
| Edge Server | Xử lý real-time tại edge | Rust |
| Web Dashboard | Giao diện quản trị | React/TypeScript |
| Mobile App | Ứng dụng di động | React Native |
| Smart Contracts | Identity Registry on-chain | Aiken (Cardano) |
| IoT SDK | SDK cho thiết bị | C/TypeScript |

### 1.3 Ràng buộc thiết kế

| Ràng buộc | Mô tả | Nguồn |
|-----------|-------|-------|
| DC-001 | Hỗ trợ thiết bị với 80KB RAM | SRS |
| DC-002 | Latency xác thực < 100ms | SRS |
| DC-003 | Hỗ trợ 1 triệu thiết bị | SRS |
| DC-004 | Sử dụng Cardano blockchain | Kinh doanh |
| DC-005 | Mã hóa ChaCha20-Poly1305 | Kỹ thuật |
| DC-006 | Zero-knowledge về private key | Bảo mật |

---

## 2. Kiến trúc tổng thể

### 2.1 Layered Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         SYSTEM ARCHITECTURE                              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                    PRESENTATION LAYER                            │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │    │
│  │  │ Web Dashboard│  │  Mobile App  │  │   API Docs   │           │    │
│  │  │   (React)    │  │(React Native)│  │  (Swagger)   │           │    │
│  │  └──────────────┘  └──────────────┘  └──────────────┘           │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                    │                                     │
│                                    ▼                                     │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                      API GATEWAY LAYER                           │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │    │
│  │  │ Rate Limiting│  │    Auth      │  │   Routing    │           │    │
│  │  │              │  │  Middleware  │  │              │           │    │
│  │  └──────────────┘  └──────────────┘  └──────────────┘           │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                    │                                     │
│                                    ▼                                     │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                     APPLICATION LAYER                            │    │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │    │
│  │  │   Backend    │  │  Edge Server │  │   Workers    │           │    │
│  │  │   Server     │  │    (Rust)    │  │   (Jobs)     │           │    │
│  │  │ (Node.js)    │  │              │  │              │           │    │
│  │  └──────────────┘  └──────────────┘  └──────────────┘           │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                    │                                     │
│                                    ▼                                     │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                       DOMAIN LAYER                               │    │
│  │  ┌───────────┐  ┌───────────┐  ┌───────────┐  ┌───────────┐    │    │
│  │  │  Device   │  │   Auth    │  │  Access   │  │ Encryption│    │    │
│  │  │  Module   │  │  Module   │  │  Control  │  │   Module  │    │    │
│  │  └───────────┘  └───────────┘  └───────────┘  └───────────┘    │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                    │                                     │
│                                    ▼                                     │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                   INFRASTRUCTURE LAYER                           │    │
│  │  ┌───────────┐  ┌───────────┐  ┌───────────┐  ┌───────────┐    │    │
│  │  │PostgreSQL │  │   Redis   │  │  Cardano  │  │  Message  │    │    │
│  │  │           │  │   Cache   │  │ Blockchain│  │   Queue   │    │    │
│  │  └───────────┘  └───────────┘  └───────────┘  └───────────┘    │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                    │                                     │
│                                    ▼                                     │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                       DEVICE LAYER                               │    │
│  │  ┌───────────┐  ┌───────────┐  ┌───────────┐  ┌───────────┐    │    │
│  │  │   ESP32   │  │  ESP8266  │  │Raspberry  │  │  Arduino  │    │    │
│  │  │           │  │           │  │    Pi     │  │           │    │    │
│  │  └───────────┘  └───────────┘  └───────────┘  └───────────┘    │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### 2.2 Deployment Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       DEPLOYMENT TOPOLOGY                                │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│     ┌────────────────────── CLOUD REGION ──────────────────────┐        │
│     │                                                           │        │
│     │  ┌─────────────────┐     ┌─────────────────┐             │        │
│     │  │   Load Balancer │────>│    API Server   │             │        │
│     │  │                 │     │   (x3 replicas) │             │        │
│     │  └─────────────────┘     └────────┬────────┘             │        │
│     │                                    │                      │        │
│     │         ┌──────────────────────────┼──────────────────┐  │        │
│     │         │                          │                   │  │        │
│     │         ▼                          ▼                   ▼  │        │
│     │  ┌────────────┐  ┌────────────┐  ┌────────────┐          │        │
│     │  │ PostgreSQL │  │   Redis    │  │   Redis    │          │        │
│     │  │  Primary   │  │   Master   │  │  Sentinel  │          │        │
│     │  └──────┬─────┘  └──────┬─────┘  └────────────┘          │        │
│     │         │               │                                 │        │
│     │         ▼               ▼                                 │        │
│     │  ┌────────────┐  ┌────────────┐                          │        │
│     │  │ PostgreSQL │  │   Redis    │                          │        │
│     │  │  Replica   │  │   Replica  │                          │        │
│     │  └────────────┘  └────────────┘                          │        │
│     │                                                           │        │
│     └───────────────────────────────────────────────────────────┘        │
│                              │                                           │
│                              │ Secure Connection                         │
│                              │                                           │
│     ┌────────────────────── EDGE ZONE ─────────────────────────┐        │
│     │                                                           │        │
│     │  ┌─────────────────────────────────────────────────────┐ │        │
│     │  │              Edge Server Cluster                     │ │        │
│     │  │  ┌───────────┐  ┌───────────┐  ┌───────────┐       │ │        │
│     │  │  │Edge Node 1│  │Edge Node 2│  │Edge Node 3│       │ │        │
│     │  │  │  (Rust)   │  │  (Rust)   │  │  (Rust)   │       │ │        │
│     │  │  └─────┬─────┘  └─────┬─────┘  └─────┬─────┘       │ │        │
│     │  └────────┼──────────────┼──────────────┼──────────────┘ │        │
│     │           │              │              │                 │        │
│     └───────────┼──────────────┼──────────────┼─────────────────┘        │
│                 │              │              │                          │
│                 ▼              ▼              ▼                          │
│     ┌────────────────────── IoT FIELD ─────────────────────────┐        │
│     │                                                           │        │
│     │    🌡️ Sensor   🔧 Actuator   📷 Camera   🚪 Lock          │        │
│     │                                                           │        │
│     │    ┌─────────────────────────────────────────────────┐   │        │
│     │    │ Local Network / WiFi / LoRaWAN / NB-IoT         │   │        │
│     │    └─────────────────────────────────────────────────┘   │        │
│     │                                                           │        │
│     └───────────────────────────────────────────────────────────┘        │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### 2.3 Component Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        COMPONENT DIAGRAM                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │                         WEB DASHBOARD                              │  │
│  │   ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐         │  │
│  │   │   Pages  │  │Components│  │  Hooks   │  │ Services │         │  │
│  │   └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘         │  │
│  │        │             │             │             │                │  │
│  │        └─────────────┴─────────────┴─────────────┘                │  │
│  │                           │                                        │  │
│  │                    ┌──────┴──────┐                                │  │
│  │                    │  API Client │                                │  │
│  │                    │   (Axios)   │                                │  │
│  │                    └──────┬──────┘                                │  │
│  └───────────────────────────┼───────────────────────────────────────┘  │
│                              │                                           │
│                              │ REST/WebSocket                            │
│                              ▼                                           │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │                        BACKEND SERVER                              │  │
│  │                                                                    │  │
│  │   ┌────────────────────────────────────────────────────────────┐  │  │
│  │   │                     Express.js App                          │  │  │
│  │   │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │  │  │
│  │   │  │  Routes  │  │Middleware│  │Controllers│ │ Validators│   │  │  │
│  │   │  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘   │  │  │
│  │   └───────┼─────────────┼─────────────┼─────────────┼──────────┘  │  │
│  │           │             │             │             │              │  │
│  │           └─────────────┴──────┬──────┴─────────────┘              │  │
│  │                                │                                    │  │
│  │   ┌────────────────────────────┴───────────────────────────────┐  │  │
│  │   │                      DOMAIN SERVICES                        │  │  │
│  │   │                                                             │  │  │
│  │   │  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐  │  │  │
│  │   │  │DeviceService  │  │ AuthService   │  │PolicyService  │  │  │  │
│  │   │  │               │  │               │  │               │  │  │  │
│  │   │  │• register()   │  │• authenticate()│ │• evaluate()   │  │  │  │
│  │   │  │• activate()   │  │• issueToken() │  │• create()     │  │  │  │
│  │   │  │• deactivate() │  │• validate()   │  │• update()     │  │  │  │
│  │   │  └───────┬───────┘  └───────┬───────┘  └───────┬───────┘  │  │  │
│  │   │          │                  │                  │           │  │  │
│  │   └──────────┼──────────────────┼──────────────────┼───────────┘  │  │
│  │              │                  │                  │               │  │
│  │   ┌──────────┴──────────────────┴──────────────────┴───────────┐  │  │
│  │   │                     CORE MODULES                            │  │  │
│  │   │                                                             │  │  │
│  │   │  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐  │  │  │
│  │   │  │   Crypto      │  │   HoBAC       │  │  Blockchain   │  │  │  │
│  │   │  │   Module      │  │   Engine      │  │   Client      │  │  │  │
│  │   │  │               │  │               │  │               │  │  │  │
│  │   │  │• chacha20()   │  │• evaluate()   │  │• register()   │  │  │  │
│  │   │  │• sign()       │  │• inherit()    │  │• verify()     │  │  │  │
│  │   │  │• verify()     │  │• conflict()   │  │• query()      │  │  │  │
│  │   │  └───────────────┘  └───────────────┘  └───────────────┘  │  │  │
│  │   │                                                             │  │  │
│  │   └─────────────────────────────────────────────────────────────┘  │  │
│  │                                                                    │  │
│  └───────────────────────────────────────────────────────────────────┘  │
│                              │                                           │
│            ┌─────────────────┼─────────────────┐                        │
│            │                 │                 │                         │
│            ▼                 ▼                 ▼                         │
│     ┌────────────┐   ┌────────────┐   ┌────────────┐                    │
│     │ PostgreSQL │   │   Redis    │   │  Cardano   │                    │
│     │            │   │            │   │ Blockchain │                    │
│     └────────────┘   └────────────┘   └────────────┘                    │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Module Design

### 3.1 Crypto Module

#### 3.1.1 Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          CRYPTO MODULE                                   │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Purpose: Cung cấp các chức năng mã hóa và bảo mật cho hệ thống         │
│                                                                          │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │                        crypto/index.ts                             │  │
│  │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐   │  │
│  │  │  chacha20.ts    │  │  session-key.ts │  │   ed25519.ts    │   │  │
│  │  │                 │  │                 │  │   (external)    │   │  │
│  │  │  • encrypt()    │  │  • generate()   │  │                 │   │  │
│  │  │  • decrypt()    │  │  • rotate()     │  │  • sign()       │   │  │
│  │  │  • derive()     │  │  • validate()   │  │  • verify()     │   │  │
│  │  │                 │  │  • revoke()     │  │  • generateKey()│   │  │
│  │  └─────────────────┘  └─────────────────┘  └─────────────────┘   │  │
│  └───────────────────────────────────────────────────────────────────┘  │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

#### 3.1.2 ChaCha20-Poly1305 Implementation

**File:** `src/crypto/chacha20.ts`

```typescript
/**
 * ChaCha20-Poly1305 Encryption Module
 * 
 * Thiết kế:
 * - AEAD (Authenticated Encryption with Associated Data)
 * - Nonce: 12 bytes (96 bits) - counter-based để tránh trùng lặp
 * - Key: 32 bytes (256 bits) - derived từ session key
 * - Tag: 16 bytes (128 bits) - authentication tag
 * 
 * Lý do chọn ChaCha20-Poly1305:
 * - Performance tốt trên thiết bị không có AES-NI
 * - Secure against timing attacks
 * - Được sử dụng rộng rãi (TLS 1.3, WireGuard)
 */

interface EncryptionResult {
  nonce: Uint8Array;      // 12 bytes
  ciphertext: Uint8Array; // variable
  tag: Uint8Array;        // 16 bytes
}

interface DecryptionInput {
  nonce: Uint8Array;
  ciphertext: Uint8Array;
  tag: Uint8Array;
  aad?: Uint8Array;       // Additional Authenticated Data
}

class ChaCha20Module {
  /**
   * Encrypt data với ChaCha20-Poly1305
   * 
   * @param plaintext - Dữ liệu cần mã hóa
   * @param key - Session key (32 bytes)
   * @param aad - Additional data (device_id, timestamp)
   * @returns EncryptionResult với nonce, ciphertext, tag
   */
  encrypt(plaintext: Uint8Array, key: Uint8Array, aad?: Uint8Array): EncryptionResult;

  /**
   * Decrypt data với ChaCha20-Poly1305
   * 
   * @param input - Encrypted data với nonce và tag
   * @param key - Session key (32 bytes)
   * @returns Plaintext nếu tag hợp lệ, throw error nếu không
   * @throws AuthenticationError nếu tag không match
   */
  decrypt(input: DecryptionInput, key: Uint8Array): Uint8Array;

  /**
   * Derive encryption key từ master key sử dụng HKDF
   * 
   * @param masterKey - Master session key
   * @param salt - Unique salt cho mỗi derivation
   * @param info - Context info (e.g., "encryption", "authentication")
   * @returns Derived key (32 bytes)
   */
  deriveKey(masterKey: Uint8Array, salt: Uint8Array, info: string): Uint8Array;
}
```

**Nonce Management:**

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         NONCE STRUCTURE                                  │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Total: 12 bytes (96 bits)                                              │
│                                                                          │
│  ┌────────────────────┬────────────────────┬─────────────────────────┐  │
│  │   Session ID       │     Timestamp      │      Counter            │  │
│  │    (4 bytes)       │     (4 bytes)      │      (4 bytes)          │  │
│  └────────────────────┴────────────────────┴─────────────────────────┘  │
│                                                                          │
│  Session ID: Random value per session, ensures uniqueness across         │
│              sessions even if counter resets                             │
│                                                                          │
│  Timestamp:  Unix timestamp in seconds (truncated to 32 bits)           │
│              Additional entropy, helps with debugging                    │
│                                                                          │
│  Counter:    Monotonically increasing per session                        │
│              Guarantees no nonce reuse within same session               │
│                                                                          │
│  CRITICAL: Nonce must NEVER repeat with same key!                       │
│  Solution:  Combination of random + timestamp + counter                  │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

#### 3.1.3 Session Key Management

**File:** `src/crypto/session-key.ts`

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     SESSION KEY LIFECYCLE                                │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  1. GENERATION                                                           │
│     ├── Source: CSPRNG (crypto.getRandomValues)                         │
│     ├── Size: 32 bytes (256 bits)                                       │
│     └── Entropy: Min 256 bits                                           │
│                                                                          │
│  2. DISTRIBUTION                                                         │
│     ├── Encrypted with device's public key (Ed25519 -> X25519)         │
│     ├── Signed by server                                                │
│     └── Sent over secure channel                                        │
│                                                                          │
│  3. STORAGE                                                              │
│     ├── Server: Redis with encryption at rest                          │
│     ├── Device: Secure enclave / Flash with encryption                  │
│     └── TTL: 1 hour                                                     │
│                                                                          │
│  4. ROTATION                                                             │
│     ├── Automatic: Every hour (default)                                 │
│     ├── On-demand: Security event                                       │
│     ├── Grace period: 5 minutes (both keys valid)                       │
│     └── Backward compatibility: Accept old key during grace             │
│                                                                          │
│  5. REVOCATION                                                           │
│     ├── Immediate: On logout/deactivation                               │
│     ├── Broadcast: Notify all edge servers                              │
│     └── Cleanup: Remove from Redis immediately                          │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

**Class Design:**

```typescript
interface SessionKey {
  id: string;           // UUID
  deviceId: string;     // Associated device
  key: Uint8Array;      // 32 bytes
  createdAt: Date;
  expiresAt: Date;
  rotationCount: number;
  previousKeyId?: string; // For grace period
}

class SessionKeyManager {
  private readonly keyTTL = 3600; // 1 hour
  private readonly gracePeriod = 300; // 5 minutes

  /**
   * Generate new session key cho device
   */
  async generate(deviceId: string): Promise<SessionKey>;

  /**
   * Rotate key, keeping old key valid during grace period
   */
  async rotate(deviceId: string): Promise<SessionKey>;

  /**
   * Validate key, returns true if valid (including grace period)
   */
  async validate(keyId: string, deviceId: string): Promise<boolean>;

  /**
   * Revoke key immediately
   */
  async revoke(deviceId: string): Promise<void>;

  /**
   * Get current valid key for device
   */
  async getCurrent(deviceId: string): Promise<SessionKey | null>;
}
```

---

### 3.2 Access Control Module (HoBAC)

#### 3.2.1 Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│               HoBAC (Hierarchy of Block-based Access Control)           │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Mô hình: ABAC (Attribute-Based) + Hierarchical + Blockchain-verified   │
│                                                                          │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │                         POLICY STRUCTURE                           │  │
│  │                                                                    │  │
│  │   Policy = {                                                       │  │
│  │     id: string,                                                    │  │
│  │     name: string,                                                  │  │
│  │     subjects: Subject[],     // WHO can access                    │  │
│  │     resources: Resource[],    // WHAT can be accessed             │  │
│  │     actions: Action[],        // HOW it can be accessed           │  │
│  │     conditions: Condition[],  // WHEN/WHERE it can be accessed    │  │
│  │     effect: 'allow' | 'deny', // Decision                         │  │
│  │     priority: number,         // For conflict resolution          │  │
│  │     inheritable: boolean      // Pass to children                  │  │
│  │   }                                                                │  │
│  │                                                                    │  │
│  └───────────────────────────────────────────────────────────────────┘  │
│                                                                          │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │                        HIERARCHY MODEL                             │  │
│  │                                                                    │  │
│  │                    ┌─────────────────┐                            │  │
│  │                    │   Organization  │                            │  │
│  │                    │   (Root Level)  │                            │  │
│  │                    └────────┬────────┘                            │  │
│  │                             │                                      │  │
│  │              ┌──────────────┼──────────────┐                      │  │
│  │              │              │              │                       │  │
│  │              ▼              ▼              ▼                       │  │
│  │       ┌──────────┐   ┌──────────┐   ┌──────────┐                  │  │
│  │       │Department│   │Department│   │Department│                  │  │
│  │       │    A     │   │    B     │   │    C     │                  │  │
│  │       └────┬─────┘   └────┬─────┘   └──────────┘                  │  │
│  │            │              │                                        │  │
│  │       ┌────┴────┐    ┌────┴────┐                                  │  │
│  │       │         │    │         │                                   │  │
│  │       ▼         ▼    ▼         ▼                                   │  │
│  │   ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐                             │  │
│  │   │Team 1│ │Team 2│ │Team 3│ │Team 4│                             │  │
│  │   └──┬───┘ └──────┘ └──┬───┘ └──────┘                             │  │
│  │      │                 │                                           │  │
│  │      ▼                 ▼                                           │  │
│  │  [Devices]         [Devices]                                       │  │
│  │                                                                    │  │
│  │  Inheritance: Parent policies apply to all descendants             │  │
│  │  Override: Child can be more restrictive, not less                │  │
│  │                                                                    │  │
│  └───────────────────────────────────────────────────────────────────┘  │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

#### 3.2.2 Policy Engine

**File:** `src/access-control/hobac.ts`

```typescript
interface Subject {
  type: 'user' | 'role' | 'group' | 'device';
  id: string;
  attributes?: Record<string, any>;
}

interface Resource {
  type: 'device' | 'device_group' | 'data' | 'action';
  id: string;
  attributes?: Record<string, any>;
}

interface Condition {
  type: 'time' | 'ip' | 'location' | 'mfa' | 'custom';
  operator: 'eq' | 'neq' | 'gt' | 'lt' | 'in' | 'contains' | 'matches';
  value: any;
}

interface Policy {
  id: string;
  name: string;
  subjects: Subject[];
  resources: Resource[];
  actions: string[];
  conditions: Condition[];
  effect: 'allow' | 'deny';
  priority: number;
  inheritable: boolean;
  organizationId: string;
  parentId?: string;
}

interface AccessRequest {
  subject: Subject;
  resource: Resource;
  action: string;
  context: {
    timestamp: Date;
    ipAddress: string;
    location?: string;
    mfaVerified?: boolean;
    [key: string]: any;
  };
}

interface AccessDecision {
  allowed: boolean;
  reason: string;
  matchedPolicy?: Policy;
  evaluationTimeMs: number;
}

class HoBACEngine {
  /**
   * Evaluate access request against policies
   * 
   * Algorithm:
   * 1. Find all applicable policies
   * 2. Filter by conditions
   * 3. Check hierarchy inheritance
   * 4. Resolve conflicts (deny wins, then priority)
   * 5. Return decision
   */
  async evaluate(request: AccessRequest): Promise<AccessDecision>;

  /**
   * Get all policies applicable to a subject
   */
  async getApplicablePolicies(subject: Subject): Promise<Policy[]>;

  /**
   * Check if conditions are satisfied
   */
  evaluateConditions(conditions: Condition[], context: any): boolean;

  /**
   * Resolve conflicts between multiple matching policies
   * Rule 1: Explicit DENY always wins
   * Rule 2: More specific policy wins
   * Rule 3: Higher priority wins
   */
  resolveConflicts(policies: Policy[]): Policy;

  /**
   * Get inherited policies from parent hierarchy
   */
  async getInheritedPolicies(organizationId: string): Promise<Policy[]>;
}
```

#### 3.2.3 Policy Evaluation Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    POLICY EVALUATION ALGORITHM                           │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Input: AccessRequest { subject, resource, action, context }            │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │ STEP 1: Find Direct Policies                                     │    │
│  │                                                                   │    │
│  │ SELECT * FROM policies WHERE                                     │    │
│  │   (subject_type, subject_id) IN subject.roles UNION subject     │    │
│  │   AND (resource_type = request.resource.type                     │    │
│  │        OR resource_id = request.resource.id)                     │    │
│  │   AND action IN request.action                                   │    │
│  │                                                                   │    │
│  │ Result: Policy[] directPolicies                                  │    │
│  └───────────────────────────────┬─────────────────────────────────┘    │
│                                  │                                       │
│                                  ▼                                       │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │ STEP 2: Get Inherited Policies                                   │    │
│  │                                                                   │    │
│  │ hierarchy = getHierarchy(resource.organizationId)                │    │
│  │ for each level in hierarchy (bottom-up):                        │    │
│  │   inheritedPolicies += getPolicies(level)                        │    │
│  │     .filter(p => p.inheritable)                                  │    │
│  │                                                                   │    │
│  │ Result: Policy[] inheritedPolicies                               │    │
│  └───────────────────────────────┬─────────────────────────────────┘    │
│                                  │                                       │
│                                  ▼                                       │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │ STEP 3: Evaluate Conditions                                      │    │
│  │                                                                   │    │
│  │ applicablePolicies = []                                          │    │
│  │ for each policy in (directPolicies + inheritedPolicies):        │    │
│  │   if evaluateConditions(policy.conditions, context):            │    │
│  │     applicablePolicies.push(policy)                              │    │
│  │                                                                   │    │
│  │ Condition evaluation:                                            │    │
│  │ • time: context.timestamp in policy.conditions.timeRange        │    │
│  │ • ip: context.ipAddress matches policy.conditions.ipRange       │    │
│  │ • mfa: context.mfaVerified == policy.conditions.requireMfa      │    │
│  │                                                                   │    │
│  │ Result: Policy[] applicablePolicies                              │    │
│  └───────────────────────────────┬─────────────────────────────────┘    │
│                                  │                                       │
│                                  ▼                                       │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │ STEP 4: Resolve Conflicts                                        │    │
│  │                                                                   │    │
│  │ if applicablePolicies.length == 0:                              │    │
│  │   return DENY (default deny)                                     │    │
│  │                                                                   │    │
│  │ // Check for explicit deny                                       │    │
│  │ denyPolicies = applicablePolicies.filter(p => p.effect == 'deny')│    │
│  │ if denyPolicies.length > 0:                                      │    │
│  │   return DENY (explicit deny wins)                               │    │
│  │                                                                   │    │
│  │ // Find highest priority allow                                   │    │
│  │ allowPolicies = applicablePolicies.filter(p => p.effect == 'allow')  │
│  │ bestPolicy = allowPolicies.sort(by priority, specificity).first()│    │
│  │                                                                   │    │
│  │ return ALLOW with matchedPolicy = bestPolicy                     │    │
│  └───────────────────────────────┬─────────────────────────────────┘    │
│                                  │                                       │
│                                  ▼                                       │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │ STEP 5: Log & Return                                             │    │
│  │                                                                   │    │
│  │ auditLog.record({                                                │    │
│  │   request,                                                       │    │
│  │   decision,                                                      │    │
│  │   matchedPolicy,                                                 │    │
│  │   evaluationTimeMs                                               │    │
│  │ });                                                              │    │
│  │                                                                   │    │
│  │ return AccessDecision                                            │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

### 3.3 Blockchain Module

#### 3.3.1 Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        BLOCKCHAIN MODULE                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Purpose: Lưu trữ và xác thực danh tính thiết bị on-chain              │
│  Network: Cardano (Preprod/Mainnet)                                      │
│  Language: Aiken (Smart Contracts)                                       │
│                                                                          │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │                    SMART CONTRACT ARCHITECTURE                     │  │
│  │                                                                    │  │
│  │  ┌─────────────────────────────────────────────────────────────┐ │  │
│  │  │                 identity_registry.ak                         │ │  │
│  │  │                                                              │ │  │
│  │  │  Datum: DeviceIdentity {                                     │ │  │
│  │  │    device_id: ByteArray,                                     │ │  │
│  │  │    public_key: ByteArray,      // Ed25519 public key        │ │  │
│  │  │    owner: Address,                                           │ │  │
│  │  │    status: Int,                 // 0=inactive, 1=active     │ │  │
│  │  │    created_at: Int,                                          │ │  │
│  │  │    metadata: Map<ByteArray, ByteArray>                       │ │  │
│  │  │  }                                                           │ │  │
│  │  │                                                              │ │  │
│  │  │  Redeemer: Action {                                          │ │  │
│  │  │    Register | Activate | Deactivate | UpdateKey | Delete    │ │  │
│  │  │  }                                                           │ │  │
│  │  │                                                              │ │  │
│  │  │  Validator: IdentityValidator                                │ │  │
│  │  │    • verify owner signature                                  │ │  │
│  │  │    • check action permissions                                │ │  │
│  │  │    • validate state transitions                              │ │  │
│  │  │                                                              │ │  │
│  │  └─────────────────────────────────────────────────────────────┘ │  │
│  │                                                                    │  │
│  │  ┌─────────────────────────────────────────────────────────────┐ │  │
│  │  │              session_key_registry.ak                         │ │  │
│  │  │                                                              │ │  │
│  │  │  Datum: SessionKeyRecord {                                   │ │  │
│  │  │    device_id: ByteArray,                                     │ │  │
│  │  │    key_hash: ByteArray,         // Hash of session key      │ │  │
│  │  │    issued_at: Int,                                           │ │  │
│  │  │    expires_at: Int,                                          │ │  │
│  │  │    issuer: Address                                           │ │  │
│  │  │  }                                                           │ │  │
│  │  │                                                              │ │  │
│  │  └─────────────────────────────────────────────────────────────┘ │  │
│  │                                                                    │  │
│  │  ┌─────────────────────────────────────────────────────────────┐ │  │
│  │  │                hobac_controller.ak                           │ │  │
│  │  │                                                              │ │  │
│  │  │  Datum: PolicyRecord {                                       │ │  │
│  │  │    policy_id: ByteArray,                                     │ │  │
│  │  │    policy_hash: ByteArray,      // Hash of policy content   │ │  │
│  │  │    organization: ByteArray,                                  │ │  │
│  │  │    created_by: Address,                                      │ │  │
│  │  │    version: Int                                              │ │  │
│  │  │  }                                                           │ │  │
│  │  │                                                              │ │  │
│  │  └─────────────────────────────────────────────────────────────┘ │  │
│  │                                                                    │  │
│  └───────────────────────────────────────────────────────────────────┘  │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

#### 3.3.2 Blockchain Client

**File:** `src/blockchain/client.ts`

```typescript
interface BlockchainConfig {
  network: 'mainnet' | 'preprod' | 'preview';
  blockfrostApiKey: string;
  scriptAddress: string;
}

interface DeviceIdentity {
  deviceId: string;
  publicKey: Uint8Array;
  owner: string;
  status: 'active' | 'inactive';
  createdAt: Date;
  metadata?: Record<string, string>;
}

interface TransactionResult {
  txHash: string;
  status: 'submitted' | 'confirmed' | 'failed';
  confirmations?: number;
}

class CardanoClient {
  private blockfrost: BlockfrostClient;
  private lucid: Lucid;

  constructor(config: BlockchainConfig);

  /**
   * Register device identity on blockchain
   * 
   * Creates a UTXO at script address with device datum
   */
  async registerDevice(identity: DeviceIdentity): Promise<TransactionResult>;

  /**
   * Query device identity from blockchain
   * 
   * Searches UTXOs at script address for matching device_id
   */
  async queryDevice(deviceId: string): Promise<DeviceIdentity | null>;

  /**
   * Verify device public key matches blockchain record
   */
  async verifyDeviceKey(deviceId: string, publicKey: Uint8Array): Promise<boolean>;

  /**
   * Update device status (activate/deactivate)
   * 
   * Consumes existing UTXO and creates new one with updated status
   */
  async updateDeviceStatus(
    deviceId: string, 
    status: 'active' | 'inactive'
  ): Promise<TransactionResult>;

  /**
   * Wait for transaction confirmation
   */
  async waitForConfirmation(
    txHash: string, 
    confirmations: number = 1
  ): Promise<boolean>;
}
```

---

### 3.4 Edge Server Module

#### 3.4.1 Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         EDGE SERVER (RUST)                               │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Purpose: Xử lý real-time connections từ IoT devices tại edge           │
│  Language: Rust (performance, safety, low latency)                       │
│                                                                          │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │                     COMPONENT STRUCTURE                            │  │
│  │                                                                    │  │
│  │  src/                                                              │  │
│  │  ├── main.rs                    // Entry point                    │  │
│  │  ├── config.rs                  // Configuration                  │  │
│  │  ├── server/                                                      │  │
│  │  │   ├── mod.rs                                                   │  │
│  │  │   ├── tcp.rs                 // TCP listener                   │  │
│  │  │   ├── websocket.rs           // WebSocket handler              │  │
│  │  │   └── coap.rs                // CoAP handler                   │  │
│  │  ├── protocol/                                                    │  │
│  │  │   ├── mod.rs                                                   │  │
│  │  │   ├── message.rs             // Message parsing                │  │
│  │  │   ├── auth.rs                // Authentication logic           │  │
│  │  │   └── encryption.rs          // ChaCha20 wrapper               │  │
│  │  ├── session/                                                     │  │
│  │  │   ├── mod.rs                                                   │  │
│  │  │   ├── manager.rs             // Session management             │  │
│  │  │   └── store.rs               // Redis connection               │  │
│  │  └── backend/                                                     │  │
│  │      ├── mod.rs                                                   │  │
│  │      └── client.rs              // Backend API client             │  │
│  │                                                                    │  │
│  └───────────────────────────────────────────────────────────────────┘  │
│                                                                          │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │                     CONNECTION HANDLING                            │  │
│  │                                                                    │  │
│  │  ┌──────────────────────────────────────────────────────────────┐ │  │
│  │  │                  Tokio Async Runtime                          │ │  │
│  │  │                                                               │ │  │
│  │  │  ┌────────────┐  ┌────────────┐  ┌────────────┐             │ │  │
│  │  │  │TCP Listener│  │WS Listener │  │CoAP Listener             │ │  │
│  │  │  │ :5683      │  │ :8080      │  │ :5684      │             │ │  │
│  │  │  └─────┬──────┘  └─────┬──────┘  └─────┬──────┘             │ │  │
│  │  │        │               │               │                     │ │  │
│  │  │        └───────────────┴───────────────┘                     │ │  │
│  │  │                        │                                      │ │  │
│  │  │                        ▼                                      │ │  │
│  │  │  ┌─────────────────────────────────────────────────────────┐ │ │  │
│  │  │  │              Connection Pool                             │ │ │  │
│  │  │  │                                                          │ │ │  │
│  │  │  │  • Max 10,000 concurrent connections per instance       │ │ │  │
│  │  │  │  • Connection timeout: 60s idle                         │ │ │  │
│  │  │  │  • Heartbeat: 30s                                       │ │ │  │
│  │  │  │                                                          │ │ │  │
│  │  │  └───────────────────────┬─────────────────────────────────┘ │ │  │
│  │  │                          │                                    │ │  │
│  │  │                          ▼                                    │ │  │
│  │  │  ┌─────────────────────────────────────────────────────────┐ │ │  │
│  │  │  │              Message Handler                             │ │ │  │
│  │  │  │                                                          │ │ │  │
│  │  │  │  1. Parse message                                       │ │ │  │
│  │  │  │  2. Decrypt if needed                                   │ │ │  │
│  │  │  │  3. Route to handler                                    │ │ │  │
│  │  │  │  4. Process                                             │ │ │  │
│  │  │  │  5. Encrypt response                                    │ │ │  │
│  │  │  │  6. Send                                                │ │ │  │
│  │  │  │                                                          │ │ │  │
│  │  │  └─────────────────────────────────────────────────────────┘ │ │  │
│  │  │                                                               │ │  │
│  │  └───────────────────────────────────────────────────────────────┘ │  │
│  │                                                                    │  │
│  └───────────────────────────────────────────────────────────────────┘  │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

#### 3.4.2 Protocol Messages

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       MESSAGE PROTOCOL                                   │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │                      BINARY MESSAGE FORMAT                          │ │
│  ├────────────────────────────────────────────────────────────────────┤ │
│  │                                                                     │ │
│  │  Byte 0:     Message Type (1 byte)                                 │ │
│  │  Byte 1-2:   Flags (2 bytes)                                       │ │
│  │  Byte 3-4:   Length (2 bytes, big-endian)                          │ │
│  │  Byte 5-N:   Payload (variable)                                    │ │
│  │                                                                     │ │
│  │  Total header: 5 bytes                                             │ │
│  │  Max payload: 65535 bytes                                          │ │
│  │                                                                     │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│  MESSAGE TYPES:                                                          │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │ 0x01 │ AUTH_REQUEST     │ Device -> Edge  │ Start authentication │   │
│  │ 0x02 │ AUTH_CHALLENGE   │ Edge -> Device  │ Challenge with nonce │   │
│  │ 0x03 │ AUTH_RESPONSE    │ Device -> Edge  │ Signed challenge     │   │
│  │ 0x04 │ AUTH_SUCCESS     │ Edge -> Device  │ Session key          │   │
│  │ 0x05 │ AUTH_FAILURE     │ Edge -> Device  │ Error code           │   │
│  │ 0x10 │ DATA_SEND        │ Device -> Edge  │ Encrypted telemetry  │   │
│  │ 0x11 │ DATA_ACK         │ Edge -> Device  │ Acknowledgment       │   │
│  │ 0x12 │ DATA_NACK        │ Edge -> Device  │ Retry request        │   │
│  │ 0x20 │ COMMAND          │ Edge -> Device  │ Encrypted command    │   │
│  │ 0x21 │ COMMAND_ACK      │ Device -> Edge  │ Command received     │   │
│  │ 0x22 │ COMMAND_RESULT   │ Device -> Edge  │ Command result       │   │
│  │ 0x30 │ KEY_ROTATION     │ Edge -> Device  │ New session key      │   │
│  │ 0x31 │ KEY_ACK          │ Device -> Edge  │ Key rotation ack     │   │
│  │ 0xF0 │ HEARTBEAT        │ Both            │ Keep-alive           │   │
│  │ 0xFF │ ERROR            │ Both            │ Error message        │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                                                                          │
│  FLAGS:                                                                  │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │ Bit 0   │ ENCRYPTED    │ Payload is encrypted                    │   │
│  │ Bit 1   │ COMPRESSED   │ Payload is compressed (LZ4)            │   │
│  │ Bit 2   │ FRAGMENTED   │ Message is fragmented                  │   │
│  │ Bit 3   │ LAST_FRAG    │ Last fragment                          │   │
│  │ Bit 4-7 │ PRIORITY     │ Message priority (0-15)                │   │
│  │ Bit 8-15│ RESERVED     │ Future use                             │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

### 3.5 Device Module

#### 3.5.1 IoT Device SDK Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          IoT DEVICE SDK                                  │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │                     SDK ARCHITECTURE                               │  │
│  │                                                                    │  │
│  │  ┌─────────────────────────────────────────────────────────────┐ │  │
│  │  │                    Application Layer                         │ │  │
│  │  │                                                              │ │  │
│  │  │  User Code:                                                  │ │  │
│  │  │  • sensor_read()                                             │ │  │
│  │  │  • actuator_control()                                        │ │  │
│  │  │  • event_handler()                                           │ │  │
│  │  │                                                              │ │  │
│  │  └──────────────────────────┬──────────────────────────────────┘ │  │
│  │                              │                                    │  │
│  │                              ▼                                    │  │
│  │  ┌─────────────────────────────────────────────────────────────┐ │  │
│  │  │                      IoT SDK API                             │ │  │
│  │  │                                                              │ │  │
│  │  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │ │  │
│  │  │  │ iot_init()  │  │iot_connect()│  │iot_send()   │         │ │  │
│  │  │  │             │  │             │  │             │          │ │  │
│  │  │  │ Initialize  │  │ Connect to  │  │ Send data   │         │ │  │
│  │  │  │ SDK         │  │ edge server │  │ (encrypted) │         │ │  │
│  │  │  └─────────────┘  └─────────────┘  └─────────────┘         │ │  │
│  │  │                                                              │ │  │
│  │  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │ │  │
│  │  │  │iot_receive()│  │iot_callback()│ │iot_close() │         │ │  │
│  │  │  │             │  │             │  │             │          │ │  │
│  │  │  │ Receive     │  │ Register    │  │ Cleanup     │         │ │  │
│  │  │  │ commands    │  │ handler     │  │ resources   │         │ │  │
│  │  │  └─────────────┘  └─────────────┘  └─────────────┘         │ │  │
│  │  │                                                              │ │  │
│  │  └──────────────────────────┬──────────────────────────────────┘ │  │
│  │                              │                                    │  │
│  │                              ▼                                    │  │
│  │  ┌─────────────────────────────────────────────────────────────┐ │  │
│  │  │                    Internal Modules                          │ │  │
│  │  │                                                              │ │  │
│  │  │  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐   │ │  │
│  │  │  │    Crypto     │  │   Protocol    │  │   Network     │   │ │  │
│  │  │  │               │  │               │  │               │   │ │  │
│  │  │  │ • Ed25519 sig │  │ • Message pack│  │ • TCP client  │   │ │  │
│  │  │  │ • ChaCha20    │  │ • Parsing     │  │ • Reconnect   │   │ │  │
│  │  │  │ • Key storage │  │ • Validation  │  │ • Heartbeat   │   │ │  │
│  │  │  └───────────────┘  └───────────────┘  └───────────────┘   │ │  │
│  │  │                                                              │ │  │
│  │  └──────────────────────────┬──────────────────────────────────┘ │  │
│  │                              │                                    │  │
│  │                              ▼                                    │  │
│  │  ┌─────────────────────────────────────────────────────────────┐ │  │
│  │  │                   Platform Abstraction                       │ │  │
│  │  │                                                              │ │  │
│  │  │  ┌───────────┐  ┌───────────┐  ┌───────────┐  ┌───────────┐│ │  │
│  │  │  │   ESP32   │  │  ESP8266  │  │Raspberry Pi│ │  Arduino  ││ │  │
│  │  │  │           │  │           │  │           │  │           ││ │  │
│  │  │  │ • WiFi    │  │ • WiFi    │  │ • Ethernet│  │ • Serial  ││ │  │
│  │  │  │ • Secure  │  │ • Limited │  │ • WiFi    │  │ • SPI     ││ │  │
│  │  │  │   storage │  │   memory  │  │ • Full OS │  │           ││ │  │
│  │  │  └───────────┘  └───────────┘  └───────────┘  └───────────┘│ │  │
│  │  │                                                              │ │  │
│  │  └─────────────────────────────────────────────────────────────┘ │  │
│  │                                                                    │  │
│  └───────────────────────────────────────────────────────────────────┘  │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

#### 3.5.2 Memory Footprint

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     SDK MEMORY REQUIREMENTS                              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Target: Support devices with 80KB RAM (ESP8266)                        │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │                    MEMORY ALLOCATION                                │ │
│  ├────────────────────────────────────────────────────────────────────┤ │
│  │                                                                     │ │
│  │  Component              │ RAM (bytes)  │ Flash (bytes) │ Notes     │ │
│  │  ──────────────────────│──────────────│───────────────│───────────│ │
│  │  Crypto (ChaCha20)     │    2,048     │    8,192      │ State     │ │
│  │  Crypto (Ed25519)      │    1,024     │   16,384      │ Verify    │ │
│  │  Network buffer        │    4,096     │        0      │ TX/RX     │ │
│  │  Session state         │      512     │        0      │ Keys+meta │ │
│  │  Protocol handler      │    1,024     │    4,096      │ State     │ │
│  │  Message queue         │    2,048     │        0      │ 4 msgs    │ │
│  │  ──────────────────────│──────────────│───────────────│───────────│ │
│  │  TOTAL SDK             │   10,752     │   28,672      │           │ │
│  │  ──────────────────────│──────────────│───────────────│───────────│ │
│  │  Available for app     │   ~65,000    │   ~900,000    │ ESP8266   │ │
│  │                                                                     │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│  OPTIMIZATION STRATEGIES:                                                │
│  1. Use stack allocation where possible                                  │
│  2. Reuse buffers for TX/RX                                             │
│  3. Lazy initialization                                                  │
│  4. Compile-time feature flags                                          │
│  5. No dynamic memory allocation after init                             │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Data Flow Design

### 4.1 Authentication Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      AUTHENTICATION DATA FLOW                            │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Device              Edge Server            Backend            Blockchain│
│    │                     │                     │                    │    │
│    │ 1. AUTH_REQUEST     │                     │                    │    │
│    │ {device_id}         │                     │                    │    │
│    │────────────────────>│                     │                    │    │
│    │                     │                     │                    │    │
│    │                     │ 2. GET_CHALLENGE    │                    │    │
│    │                     │ {device_id}         │                    │    │
│    │                     │────────────────────>│                    │    │
│    │                     │                     │                    │    │
│    │                     │                     │ 3. Lookup device   │    │
│    │                     │                     │────────────────────>    │
│    │                     │                     │                    │    │
│    │                     │                     │ 4. {device_data}   │    │
│    │                     │                     │<────────────────────    │
│    │                     │                     │                    │    │
│    │                     │                     │ 5. Generate nonce  │    │
│    │                     │                     │    Store in Redis  │    │
│    │                     │                     │                    │    │
│    │                     │ 6. CHALLENGE        │                    │    │
│    │                     │ {nonce, ts, ttl}    │                    │    │
│    │                     │<────────────────────│                    │    │
│    │                     │                     │                    │    │
│    │ 7. CHALLENGE        │                     │                    │    │
│    │ {nonce, ts, ttl}    │                     │                    │    │
│    │<────────────────────│                     │                    │    │
│    │                     │                     │                    │    │
│    │ 8. Sign(nonce)      │                     │                    │    │
│    │    with private_key │                     │                    │    │
│    │                     │                     │                    │    │
│    │ 9. AUTH_RESPONSE    │                     │                    │    │
│    │ {device_id, sig}    │                     │                    │    │
│    │────────────────────>│                     │                    │    │
│    │                     │                     │                    │    │
│    │                     │ 10. VERIFY          │                    │    │
│    │                     │ {device_id, sig}    │                    │    │
│    │                     │────────────────────>│                    │    │
│    │                     │                     │                    │    │
│    │                     │                     │ 11. Get public_key │    │
│    │                     │                     │    from cache/chain│    │
│    │                     │                     │────────────────────>    │
│    │                     │                     │                    │    │
│    │                     │                     │ 12. Verify sig     │    │
│    │                     │                     │                    │    │
│    │                     │                     │ 13. Generate       │    │
│    │                     │                     │     session_key    │    │
│    │                     │                     │                    │    │
│    │                     │ 14. AUTH_SUCCESS    │                    │    │
│    │                     │ {session_key_enc}   │                    │    │
│    │                     │<────────────────────│                    │    │
│    │                     │                     │                    │    │
│    │                     │ 15. Cache session   │                    │    │
│    │                     │     in local Redis  │                    │    │
│    │                     │                     │                    │    │
│    │ 16. AUTH_SUCCESS    │                     │                    │    │
│    │ {session_key_enc}   │                     │                    │    │
│    │<────────────────────│                     │                    │    │
│    │                     │                     │                    │    │
│    │ 17. Decrypt         │                     │                    │    │
│    │     session_key     │                     │                    │    │
│    │                     │                     │                    │    │
│    ╔═════════════════════╧═════════════════════════════════════════╗    │
│    ║              ENCRYPTED CHANNEL ESTABLISHED                     ║    │
│    ╚════════════════════════════════════════════════════════════════╝    │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### 4.2 Data Transmission Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                   ENCRYPTED DATA TRANSMISSION FLOW                       │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Device              Edge Server            Backend            Database  │
│    │                     │                     │                    │    │
│    │ 1. Prepare data     │                     │                    │    │
│    │    {temp: 25.5,     │                     │                    │    │
│    │     humidity: 60}   │                     │                    │    │
│    │                     │                     │                    │    │
│    │ 2. Generate nonce   │                     │                    │    │
│    │    (12 bytes)       │                     │                    │    │
│    │                     │                     │                    │    │
│    │ 3. AAD = device_id  │                     │                    │    │
│    │        || timestamp │                     │                    │    │
│    │                     │                     │                    │    │
│    │ 4. Encrypt with     │                     │                    │    │
│    │    ChaCha20-Poly1305│                     │                    │    │
│    │                     │                     │                    │    │
│    │ 5. DATA_SEND        │                     │                    │    │
│    │ [nonce|cipher|tag]  │                     │                    │    │
│    │────────────────────>│                     │                    │    │
│    │                     │                     │                    │    │
│    │                     │ 6. Lookup session   │                    │    │
│    │                     │    by device_id     │                    │    │
│    │                     │                     │                    │    │
│    │                     │ 7. Verify nonce     │                    │    │
│    │                     │    not replayed     │                    │    │
│    │                     │                     │                    │    │
│    │                     │ 8. Decrypt message  │                    │    │
│    │                     │    Verify tag       │                    │    │
│    │                     │                     │                    │    │
│    │                     │ 9. Forward data     │                    │    │
│    │                     │ {device_id, data,   │                    │    │
│    │                     │  timestamp}         │                    │    │
│    │                     │────────────────────>│                    │    │
│    │                     │                     │                    │    │
│    │                     │                     │ 10. Validate       │    │
│    │                     │                     │     schema         │    │
│    │                     │                     │                    │    │
│    │                     │                     │ 11. Store in DB    │    │
│    │                     │                     │────────────────────>    │
│    │                     │                     │                    │    │
│    │                     │                     │ 12. Process        │    │
│    │                     │                     │     (alerts, etc)  │    │
│    │                     │                     │                    │    │
│    │                     │ 13. ACK             │                    │    │
│    │                     │<────────────────────│                    │    │
│    │                     │                     │                    │    │
│    │ 14. DATA_ACK        │                     │                    │    │
│    │ {seq, status}       │                     │                    │    │
│    │<────────────────────│                     │                    │    │
│    │                     │                     │                    │    │
│                                                                          │
│  ERROR HANDLING:                                                         │
│  • Nonce replay → Reject, log security event                            │
│  • Tag mismatch → Reject, request retransmission                        │
│  • Session expired → Trigger re-authentication                          │
│  • Backend error → Queue for retry, send NACK to device                 │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 5. Interface Design

### 5.1 REST API Design

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          REST API STRUCTURE                              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Base URL: https://api.iotverify.example.com/v1                         │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │                        RESOURCE ENDPOINTS                           │ │
│  ├────────────────────────────────────────────────────────────────────┤ │
│  │                                                                     │ │
│  │  /auth                                                              │ │
│  │    POST /login              → User login                           │ │
│  │    POST /logout             → User logout                          │ │
│  │    POST /refresh            → Refresh token                        │ │
│  │    POST /device/challenge   → Get device challenge                 │ │
│  │    POST /device/verify      → Verify device signature              │ │
│  │                                                                     │ │
│  │  /devices                                                           │ │
│  │    GET  /                   → List devices (paginated)             │ │
│  │    POST /                   → Register device                      │ │
│  │    GET  /:id                → Get device details                   │ │
│  │    PUT  /:id                → Update device                        │ │
│  │    DELETE /:id              → Delete device                        │ │
│  │    POST /:id/activate       → Activate device                      │ │
│  │    POST /:id/deactivate     → Deactivate device                    │ │
│  │    GET  /:id/sessions       → List device sessions                 │ │
│  │    GET  /:id/telemetry      → Get device telemetry                 │ │
│  │                                                                     │ │
│  │  /policies                                                          │ │
│  │    GET  /                   → List policies                        │ │
│  │    POST /                   → Create policy                        │ │
│  │    GET  /:id                → Get policy details                   │ │
│  │    PUT  /:id                → Update policy                        │ │
│  │    DELETE /:id              → Delete policy                        │ │
│  │    POST /:id/test           → Test policy (dry run)                │ │
│  │                                                                     │ │
│  │  /organizations                                                     │ │
│  │    GET  /                   → List organizations                   │ │
│  │    POST /                   → Create organization                  │ │
│  │    GET  /:id                → Get organization                     │ │
│  │    GET  /:id/hierarchy      → Get organization hierarchy           │ │
│  │                                                                     │ │
│  │  /users                                                             │ │
│  │    GET  /                   → List users                           │ │
│  │    POST /                   → Create user                          │ │
│  │    GET  /:id                → Get user                             │ │
│  │    PUT  /:id                → Update user                          │ │
│  │    DELETE /:id              → Delete user                          │ │
│  │                                                                     │ │
│  │  /alerts                                                            │ │
│  │    GET  /                   → List alerts                          │ │
│  │    POST /:id/acknowledge    → Acknowledge alert                    │ │
│  │    POST /:id/resolve        → Resolve alert                        │ │
│  │                                                                     │ │
│  │  /audit                                                             │ │
│  │    GET  /logs               → List audit logs                      │ │
│  │    GET  /logs/:id           → Get audit log detail                 │ │
│  │                                                                     │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│  COMMON HEADERS:                                                         │
│  • Authorization: Bearer <token>                                        │
│  • X-Request-ID: <uuid>                                                 │
│  • Content-Type: application/json                                       │
│                                                                          │
│  PAGINATION:                                                             │
│  • ?page=1&limit=20                                                     │
│  • Response: { data: [], meta: { total, page, limit, pages } }          │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### 5.2 WebSocket API

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         WEBSOCKET API                                    │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Endpoint: wss://api.iotverify.example.com/v1/ws                        │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │                      CONNECTION LIFECYCLE                           │ │
│  ├────────────────────────────────────────────────────────────────────┤ │
│  │                                                                     │ │
│  │  1. Connect with auth token                                        │ │
│  │     ws.connect(url, { headers: { Authorization: Bearer <token> }}) │ │
│  │                                                                     │ │
│  │  2. Subscribe to topics                                            │ │
│  │     { type: "subscribe", topics: ["devices.*", "alerts.critical"] }│ │
│  │                                                                     │ │
│  │  3. Receive events                                                  │ │
│  │     { type: "event", topic: "devices.status", data: {...} }        │ │
│  │                                                                     │ │
│  │  4. Heartbeat (every 30s)                                          │ │
│  │     { type: "ping" } → { type: "pong" }                            │ │
│  │                                                                     │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │                          TOPICS                                     │ │
│  ├────────────────────────────────────────────────────────────────────┤ │
│  │                                                                     │ │
│  │  devices.*                → All device events                      │ │
│  │  devices.status           → Device status changes                  │ │
│  │  devices.{id}.telemetry   → Specific device telemetry              │ │
│  │  devices.{id}.alerts      → Specific device alerts                 │ │
│  │                                                                     │ │
│  │  alerts.*                 → All alerts                             │ │
│  │  alerts.critical          → Critical alerts only                   │ │
│  │  alerts.{id}              → Specific alert updates                 │ │
│  │                                                                     │ │
│  │  system.health            → System health updates                  │ │
│  │  system.metrics           → System metrics                         │ │
│  │                                                                     │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │                      MESSAGE FORMAT                                 │ │
│  ├────────────────────────────────────────────────────────────────────┤ │
│  │                                                                     │ │
│  │  {                                                                  │ │
│  │    "type": "event" | "subscribe" | "unsubscribe" | "ping" | "pong",│ │
│  │    "id": "<message-id>",                                           │ │
│  │    "topic": "<topic-name>",                                        │ │
│  │    "data": { ... },                                                │ │
│  │    "timestamp": "<ISO-8601>"                                       │ │
│  │  }                                                                  │ │
│  │                                                                     │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 6. Security Design

### 6.1 Security Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       SECURITY ARCHITECTURE                              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │                    DEFENSE IN DEPTH                                │  │
│  │                                                                    │  │
│  │  Layer 1: Network Security                                        │  │
│  │  ├── TLS 1.3 for all external connections                        │  │
│  │  ├── Firewall rules (WAF)                                         │  │
│  │  ├── DDoS protection                                              │  │
│  │  └── VPC isolation                                                 │  │
│  │                                                                    │  │
│  │  Layer 2: Authentication                                          │  │
│  │  ├── Ed25519 signatures (devices)                                 │  │
│  │  ├── JWT tokens (users)                                           │  │
│  │  ├── MFA support                                                   │  │
│  │  └── API key authentication                                        │  │
│  │                                                                    │  │
│  │  Layer 3: Authorization                                           │  │
│  │  ├── HoBAC policy engine                                          │  │
│  │  ├── Role-based access                                            │  │
│  │  └── Resource-level permissions                                    │  │
│  │                                                                    │  │
│  │  Layer 4: Data Security                                           │  │
│  │  ├── ChaCha20-Poly1305 encryption                                 │  │
│  │  ├── Encryption at rest (database)                                │  │
│  │  ├── Key rotation (hourly)                                        │  │
│  │  └── Secure key storage                                           │  │
│  │                                                                    │  │
│  │  Layer 5: Audit & Monitoring                                      │  │
│  │  ├── Complete audit trail                                         │  │
│  │  ├── Security event logging                                       │  │
│  │  ├── Anomaly detection                                            │  │
│  │  └── Real-time alerts                                             │  │
│  │                                                                    │  │
│  └───────────────────────────────────────────────────────────────────┘  │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### 6.2 Cryptographic Standards

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     CRYPTOGRAPHIC STANDARDS                              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │                       ALGORITHMS                                    │ │
│  ├────────────────────────────────────────────────────────────────────┤ │
│  │                                                                     │ │
│  │  Purpose              │ Algorithm         │ Key Size    │ Notes    │ │
│  │  ─────────────────────│───────────────────│─────────────│──────────│ │
│  │  Device signing       │ Ed25519           │ 256-bit     │ RFC 8032 │ │
│  │  Symmetric encryption │ ChaCha20-Poly1305 │ 256-bit     │ RFC 8439 │ │
│  │  Key derivation       │ HKDF-SHA256       │ 256-bit     │ RFC 5869 │ │
│  │  Password hashing     │ Argon2id          │ 256-bit     │ RFC 9106 │ │
│  │  TLS                  │ TLS 1.3           │ ECDHE       │ RFC 8446 │ │
│  │  Random generation    │ CSPRNG            │ System      │ OS-level │ │
│  │                                                                     │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │                     KEY MANAGEMENT                                  │ │
│  ├────────────────────────────────────────────────────────────────────┤ │
│  │                                                                     │ │
│  │  Key Type            │ Storage           │ Rotation    │ Backup    │ │
│  │  ────────────────────│───────────────────│─────────────│───────────│ │
│  │  Device private key  │ Secure enclave    │ Never       │ User      │ │
│  │  Session key         │ Redis (encrypted) │ Hourly      │ N/A       │ │
│  │  Server signing key  │ HSM / Vault       │ Yearly      │ Encrypted │ │
│  │  Database key        │ Vault             │ Quarterly   │ Encrypted │ │
│  │  TLS certificate     │ Vault             │ 90 days     │ N/A       │ │
│  │                                                                     │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 7. Quyết định thiết kế

### 7.1 Architecture Decision Records (ADRs)

#### ADR-001: ChaCha20-Poly1305 vs AES-GCM

```
┌─────────────────────────────────────────────────────────────────────────┐
│  ADR-001: CHỌN CHACHA20-POLY1305 CHO MÃ HÓA                             │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Status: Accepted                                                        │
│  Date: 2024-01-15                                                        │
│                                                                          │
│  CONTEXT:                                                                │
│  Cần chọn thuật toán mã hóa symmetric cho device-to-edge communication. │
│  Hai lựa chọn chính: AES-256-GCM và ChaCha20-Poly1305.                 │
│                                                                          │
│  DECISION:                                                               │
│  Sử dụng ChaCha20-Poly1305 (RFC 8439).                                  │
│                                                                          │
│  RATIONALE:                                                              │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │ Criteria          │ AES-256-GCM        │ ChaCha20-Poly1305         │ │
│  │ ──────────────────│────────────────────│───────────────────────────│ │
│  │ Software perf     │ Slower w/o AES-NI  │ Fast on all CPUs         ✓│ │
│  │ ESP32/ESP8266     │ No AES-NI          │ Native support           ✓│ │
│  │ Security          │ Proven             │ Proven                   ✓│ │
│  │ Timing attacks    │ Vulnerable if impl │ Resistant by design      ✓│ │
│  │ TLS 1.3 support   │ Yes                │ Yes                      ✓│ │
│  │ Industry adoption │ High               │ High (Google, Cloudflare)✓│ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│  CONSEQUENCES:                                                           │
│  + Performance tốt trên tất cả thiết bị IoT                             │
│  + Không cần kiểm tra hardware acceleration                             │
│  + Consistent timing (chống side-channel attack)                        │
│  - Một số legacy system có thể không hỗ trợ                             │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

#### ADR-002: Cardano Blockchain Choice

```
┌─────────────────────────────────────────────────────────────────────────┐
│  ADR-002: CHỌN CARDANO BLOCKCHAIN                                        │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Status: Accepted                                                        │
│  Date: 2024-01-10                                                        │
│                                                                          │
│  CONTEXT:                                                                │
│  Cần blockchain để lưu trữ device identity với:                         │
│  - Immutability                                                          │
│  - Low transaction cost                                                  │
│  - Smart contract capability                                             │
│  - Academic rigor                                                        │
│                                                                          │
│  OPTIONS CONSIDERED:                                                     │
│  1. Ethereum - High gas fees, proven but expensive                      │
│  2. Solana - Fast but centralized concerns                              │
│  3. Cardano - Low fees, formal verification, academic foundation        │
│  4. Hyperledger - Private, requires own infrastructure                  │
│                                                                          │
│  DECISION:                                                               │
│  Sử dụng Cardano với ngôn ngữ Aiken cho smart contracts.                │
│                                                                          │
│  RATIONALE:                                                              │
│  1. Transaction fees: ~0.2 ADA ($0.06) - phù hợp với số lượng devices   │
│  2. Formal verification: Aiken có type-checking mạnh                    │
│  3. UTXO model: Phù hợp với IoT identity pattern                        │
│  4. Sustainability: Proof-of-Stake, low energy                          │
│  5. Academic foundation: Peer-reviewed research                         │
│                                                                          │
│  CONSEQUENCES:                                                           │
│  + Low cost per device registration                                      │
│  + High security với formal methods                                      │
│  + Growing ecosystem                                                     │
│  - Smaller developer community than Ethereum                             │
│  - Aiken is newer language (less tooling)                               │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

#### ADR-003: Rust for Edge Server

```
┌─────────────────────────────────────────────────────────────────────────┐
│  ADR-003: SỬ DỤNG RUST CHO EDGE SERVER                                   │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Status: Accepted                                                        │
│  Date: 2024-01-12                                                        │
│                                                                          │
│  CONTEXT:                                                                │
│  Edge server cần xử lý:                                                  │
│  - 10,000+ concurrent connections                                        │
│  - Low latency (<10ms)                                                  │
│  - High throughput                                                       │
│  - Memory safety                                                         │
│                                                                          │
│  OPTIONS CONSIDERED:                                                     │
│  1. Node.js - Easy development, single-threaded                         │
│  2. Go - Good concurrency, garbage collection pauses                    │
│  3. C++ - Fast but memory unsafe                                        │
│  4. Rust - Fast, memory safe, zero-cost abstractions                    │
│                                                                          │
│  DECISION:                                                               │
│  Sử dụng Rust với Tokio async runtime.                                  │
│                                                                          │
│  RATIONALE:                                                              │
│  1. Memory safety: No GC pauses, no memory leaks                        │
│  2. Performance: Comparable to C/C++                                     │
│  3. Concurrency: Tokio handles 100k+ connections                        │
│  4. Security: Type system prevents many bugs                            │
│  5. Ecosystem: Strong crypto libraries (ring, chacha20poly1305)         │
│                                                                          │
│  CONSEQUENCES:                                                           │
│  + Predictable latency (no GC)                                          │
│  + Memory safe by default                                               │
│  + Excellent performance                                                 │
│  - Steeper learning curve                                               │
│  - Longer compilation times                                              │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

#### ADR-004: Session Key Rotation Strategy

```
┌─────────────────────────────────────────────────────────────────────────┐
│  ADR-004: CHIẾN LƯỢC ROTATION SESSION KEY                               │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Status: Accepted                                                        │
│  Date: 2024-01-18                                                        │
│                                                                          │
│  CONTEXT:                                                                │
│  Session keys cần được rotation định kỳ để:                             │
│  - Limit exposure nếu key bị compromise                                 │
│  - Comply với security best practices                                    │
│  - Limit data exposure per key                                          │
│                                                                          │
│  DECISION:                                                               │
│  - Rotation interval: 1 hour                                            │
│  - Grace period: 5 minutes (cả hai keys đều valid)                      │
│  - Proactive rotation: Server khởi tạo trước khi expire                 │
│                                                                          │
│  ROTATION FLOW:                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │                                                                     │ │
│  │  T=0        T=55min     T=60min    T=65min                         │ │
│  │  │            │            │          │                             │ │
│  │  ▼            ▼            ▼          ▼                             │ │
│  │  Key A      New Key B    Key A      Only                            │ │
│  │  issued     generated    invalid    Key B                           │ │
│  │                          Both       valid                           │ │
│  │              ├─────────────┤                                        │ │
│  │              Grace Period                                           │ │
│  │                                                                     │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│  RATIONALE:                                                              │
│  1. 1 hour: Balance giữa security và overhead                           │
│  2. 5 min grace: Handle network delays, retries                         │
│  3. Proactive: Avoid disruption to device operations                    │
│                                                                          │
│  CONSEQUENCES:                                                           │
│  + Limited exposure window                                               │
│  + Seamless rotation (no message loss)                                  │
│  + Compliant with security standards                                     │
│  - Slight overhead từ rotation process                                   │
│  - Complexity trong handling multiple valid keys                         │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 8. Phụ lục

### 8.1 Glossary

| Term | Definition |
|------|------------|
| AEAD | Authenticated Encryption with Associated Data |
| ChaCha20-Poly1305 | Stream cipher + MAC combination |
| Edge Server | Server đặt gần thiết bị, xử lý real-time |
| HoBAC | Hierarchy of Block-based Access Control |
| HKDF | HMAC-based Key Derivation Function |
| Nonce | Number used once, prevents replay attacks |
| Session Key | Symmetric key cho encrypted communication |
| UTXO | Unspent Transaction Output (Cardano model) |

### 8.2 References

1. RFC 8439 - ChaCha20 and Poly1305 for IETF Protocols
2. RFC 8032 - Edwards-Curve Digital Signature Algorithm (EdDSA)
3. RFC 5869 - HMAC-based Extract-and-Expand Key Derivation Function
4. Cardano Documentation - https://docs.cardano.org/
5. Aiken Language - https://aiken-lang.org/

### 8.3 Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 0.1 | 2024-01-15 | Architecture Team | Initial draft |
| 0.5 | 2024-01-20 | Security Team | Security review |
| 1.0 | 2024-01-22 | All Teams | Final approval |

---

*Tài liệu này được kiểm soát phiên bản. Mọi thay đổi cần được review và approve.*
