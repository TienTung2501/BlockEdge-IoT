# Software Requirements Specification (SRS)

## IoT Verify Edge - Hệ thống Xác thực và Ủy quyền Bảo mật cho IoT

| Thông tin tài liệu | |
|-------------------|---|
| **Phiên bản** | 1.0.0 |
| **Ngày tạo** | 2024-01-20 |
| **Cập nhật lần cuối** | 2024-02-05 |
| **Trạng thái** | Approved |
| **Tài liệu tham chiếu** | BRD v1.0.0 |

---

## Mục lục

1. [Giới thiệu](#1-giới-thiệu)
2. [Mô tả tổng quan hệ thống](#2-mô-tả-tổng-quan-hệ-thống)
3. [Yêu cầu chức năng](#3-yêu-cầu-chức-năng)
4. [Yêu cầu phi chức năng](#4-yêu-cầu-phi-chức-năng)
5. [Yêu cầu giao diện](#5-yêu-cầu-giao-diện)
6. [Ràng buộc thiết kế](#6-ràng-buộc-thiết-kế)
7. [Ma trận truy vết yêu cầu](#7-ma-trận-truy-vết-yêu-cầu)
8. [Phụ lục](#8-phụ-lục)

---

## 1. Giới thiệu

### 1.1 Mục đích

Tài liệu Software Requirements Specification (SRS) này mô tả chi tiết các yêu cầu kỹ thuật và chức năng của hệ thống **IoT Verify Edge**. Tài liệu phục vụ như:

- Hợp đồng kỹ thuật giữa stakeholders và development team
- Cơ sở để thiết kế và phát triển hệ thống
- Tài liệu tham chiếu cho testing và validation
- Baseline cho quản lý thay đổi

### 1.2 Phạm vi

Tài liệu này bao gồm:

- Tất cả yêu cầu chức năng của hệ thống
- Yêu cầu phi chức năng (hiệu năng, bảo mật, khả năng mở rộng)
- Yêu cầu về giao diện (người dùng, hệ thống, phần cứng)
- Ràng buộc thiết kế và triển khai

### 1.3 Đối tượng sử dụng

| Đối tượng | Mục đích |
|-----------|----------|
| Solution Architects | Thiết kế kiến trúc hệ thống |
| Developers | Hiểu yêu cầu để implement |
| QA Engineers | Xây dựng test cases |
| Technical Writers | Viết documentation |
| Project Managers | Quản lý scope và timeline |

### 1.4 Quy ước ký hiệu

| Ký hiệu | Ý nghĩa |
|---------|---------|
| **[REQ-XXX-NNN]** | Mã định danh yêu cầu |
| **FR** | Functional Requirement |
| **NFR** | Non-Functional Requirement |
| **IR** | Interface Requirement |
| **P0** | Ưu tiên Critical/Must Have |
| **P1** | Ưu tiên High/Should Have |
| **P2** | Ưu tiên Medium/Could Have |
| **P3** | Ưu tiên Low/Won't Have (this release) |
| **SHALL** | Bắt buộc |
| **SHOULD** | Khuyến nghị mạnh |
| **MAY** | Tùy chọn |

---

## 2. Mô tả tổng quan hệ thống

### 2.1 Bối cảnh hệ thống

IoT Verify Edge là một framework bảo mật cho hệ sinh thái IoT, bao gồm các thành phần chính:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           SYSTEM CONTEXT DIAGRAM                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│                    ┌──────────────────────────────────┐                     │
│                    │         External Systems         │                     │
│                    │  • Cardano Blockchain (Testnet)  │                     │
│                    │  • Blockfrost API               │                     │
│                    │  • Cloud Provider (AWS/GCP)     │                     │
│                    └──────────────┬───────────────────┘                     │
│                                   │                                          │
│                                   ▼                                          │
│  ┌────────────────┐    ┌─────────────────────────────────┐    ┌──────────┐  │
│  │                │    │                                 │    │          │  │
│  │  System Admin  │◄──►│       IoT VERIFY EDGE           │◄──►│  IoT     │  │
│  │  (Web/Mobile)  │    │                                 │    │  Devices │  │
│  │                │    │  • Backend API                  │    │          │  │
│  └────────────────┘    │  • Edge Server                  │    └──────────┘  │
│                        │  • Web Dashboard                │                   │
│  ┌────────────────┐    │  • Mobile App                   │    ┌──────────┐  │
│  │                │    │  • Smart Contracts              │    │          │  │
│  │  IoT Developer │◄──►│                                 │◄──►│  Edge    │  │
│  │  (SDK/API)     │    │                                 │    │  Servers │  │
│  │                │    └─────────────────────────────────┘    │          │  │
│  └────────────────┘                                           └──────────┘  │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 2.2 Các thành phần hệ thống

| Thành phần | Mô tả | Công nghệ |
|------------|-------|-----------|
| **Backend Server** | API server chính, xử lý business logic | Node.js, Express, TypeScript |
| **Edge Server** | Gateway tại biên, mã hóa/giải mã | Rust |
| **Web Dashboard** | Giao diện quản trị web | React, Vite, Tailwind CSS |
| **Mobile App** | Ứng dụng di động iOS/Android | React Native, Expo |
| **Smart Contracts** | Logic on-chain | Aiken (Cardano) |
| **IoT Firmware** | Client library cho thiết bị | C/C++, MicroPython |
| **Database** | Lưu trữ dữ liệu | PostgreSQL, Redis |

### 2.3 Người dùng hệ thống

| Actor | Mô tả | Quyền chính |
|-------|-------|-------------|
| **Super Admin** | Quản trị viên cao nhất | Toàn quyền hệ thống |
| **Organization Admin** | Quản trị tổ chức | Quản lý users, devices, policies trong org |
| **Operator** | Vận hành hệ thống | Giám sát, quản lý devices |
| **Developer** | Nhà phát triển | Truy cập API, SDK |
| **IoT Device** | Thiết bị IoT | Xác thực, gửi/nhận dữ liệu |
| **Edge Server** | Máy chủ biên | Proxy, mã hóa, caching |

### 2.4 Giả định và phụ thuộc

#### Giả định

| ID | Giả định | Tác động nếu sai |
|----|----------|------------------|
| A1 | Cardano testnet có uptime > 99% | Cần fallback mechanism |
| A2 | Thiết bị có tối thiểu 64KB RAM | Giới hạn supported devices |
| A3 | Network latency < 200ms đến Edge Server | Cần thêm Edge Servers |
| A4 | Blockfrost API có rate limit đủ dùng | Cần self-hosted node |

#### Phụ thuộc

| ID | Phụ thuộc | Loại | Rủi ro |
|----|-----------|------|--------|
| D1 | Cardano Blockchain | External | Medium |
| D2 | Blockfrost API | External | Medium |
| D3 | PostgreSQL 15+ | Infrastructure | Low |
| D4 | Redis 7+ | Infrastructure | Low |
| D5 | Node.js 20+ | Runtime | Low |
| D6 | Rust 1.75+ | Runtime | Low |

---

## 3. Yêu cầu chức năng

### 3.1 Module: Device Identity Management

#### FR-DIM-001: Device Registration

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-DIM-001 |
| **Tên** | Device Registration |
| **Ưu tiên** | P0 |
| **Mô tả** | Hệ thống SHALL cho phép đăng ký thiết bị IoT mới với danh tính duy nhất |

**Đầu vào:**
| Field | Type | Required | Validation |
|-------|------|----------|------------|
| device_id | string | Yes | UUID v4, unique |
| name | string | Yes | 3-100 chars, alphanumeric |
| type | enum | Yes | sensor, actuator, gateway, controller |
| public_key | string | Yes | Ed25519 public key (64 hex chars) |
| metadata | object | No | Max 10KB JSON |
| organization_id | string | Yes | Valid org UUID |

**Đầu ra:**
| Field | Type | Description |
|-------|------|-------------|
| device | object | Device record created |
| blockchain_tx | string | Transaction hash on Cardano |
| registration_token | string | One-time token for device activation |

**Luồng xử lý:**
```
1. Validate input data
2. Check device_id uniqueness
3. Verify public key format
4. Create device record in database (status: pending)
5. Submit identity to blockchain:
   a. Build transaction with device metadata
   b. Sign with system key
   c. Submit via Blockfrost
   d. Wait for confirmation
6. Update device status to: registered
7. Generate registration token
8. Return response
```

**Business Rules:**
- BR1: Mỗi device_id chỉ được đăng ký một lần
- BR2: Public key phải unique trong toàn hệ thống
- BR3: Device phải thuộc một organization
- BR4: Blockchain transaction phải được confirm trong 5 phút

**Error Handling:**
| Error Code | Condition | Response |
|------------|-----------|----------|
| 400 | Invalid input | Validation error details |
| 409 | Device ID exists | "Device already registered" |
| 409 | Public key exists | "Public key already in use" |
| 503 | Blockchain unavailable | Retry with exponential backoff |

---

#### FR-DIM-002: Device Activation

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-DIM-002 |
| **Tên** | Device Activation |
| **Ưu tiên** | P0 |
| **Mô tả** | Hệ thống SHALL cho phép kích hoạt thiết bị đã đăng ký |

**Đầu vào:**
| Field | Type | Required | Validation |
|-------|------|----------|------------|
| device_id | string | Yes | Existing device |
| registration_token | string | Yes | Valid, unexpired token |
| activation_proof | string | Yes | Signature of token with device private key |

**Luồng xử lý:**
```
1. Lookup device by device_id
2. Verify registration_token:
   a. Check token exists and matches device
   b. Check token not expired (24h validity)
   c. Check token not already used
3. Verify activation_proof:
   a. Retrieve device public key from blockchain
   b. Verify signature of token
4. Update device status to: active
5. Invalidate registration token
6. Issue initial session key
7. Return activation confirmation
```

---

#### FR-DIM-003: Device Deactivation

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-DIM-003 |
| **Tên** | Device Deactivation |
| **Ưu tiên** | P0 |
| **Mô tả** | Hệ thống SHALL cho phép vô hiệu hóa thiết bị |

**Đầu vào:**
| Field | Type | Required | Validation |
|-------|------|----------|------------|
| device_id | string | Yes | Existing active device |
| reason | string | Yes | Min 10 chars |
| revoke_sessions | boolean | No | Default: true |

**Luồng xử lý:**
```
1. Verify caller has permission (admin or org admin)
2. Lookup device
3. If revoke_sessions = true:
   a. Invalidate all active session keys
   b. Disconnect device from Edge Server
4. Update device status to: inactive
5. Record deactivation in audit log
6. Optionally: submit status change to blockchain
7. Return confirmation
```

---

#### FR-DIM-004: Device Query

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-DIM-004 |
| **Tên** | Device Query |
| **Ưu tiên** | P1 |
| **Mô tả** | Hệ thống SHALL cho phép truy vấn danh sách và chi tiết thiết bị |

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| organization_id | string | Filter by organization |
| type | enum[] | Filter by device types |
| status | enum[] | Filter by status (active, inactive, pending) |
| search | string | Search by name or ID |
| page | number | Pagination (default: 1) |
| limit | number | Items per page (default: 20, max: 100) |
| sort | string | Sort field (default: created_at) |
| order | enum | asc or desc (default: desc) |

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "device_id": "device-001",
      "name": "Temperature Sensor 1",
      "type": "sensor",
      "status": "active",
      "public_key": "ed25519_pk...",
      "organization_id": "uuid",
      "last_seen": "2024-01-20T10:30:00Z",
      "created_at": "2024-01-15T08:00:00Z",
      "metadata": {...}
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "total_pages": 8
  }
}
```

---

### 3.2 Module: Authentication

#### FR-AUTH-001: Challenge-Response Authentication

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-AUTH-001 |
| **Tên** | Challenge-Response Authentication |
| **Ưu tiên** | P0 |
| **Mô tả** | Hệ thống SHALL xác thực thiết bị sử dụng challenge-response protocol |

**Protocol Flow:**

```
Device                          Edge Server                      Backend
   │                                 │                               │
   │  1. AUTH_REQUEST               │                               │
   │  {device_id}                   │                               │
   │────────────────────────────────>│                               │
   │                                 │  2. GET_CHALLENGE             │
   │                                 │  {device_id}                  │
   │                                 │──────────────────────────────>│
   │                                 │                               │
   │                                 │  3. CHALLENGE                 │
   │                                 │  {nonce, timestamp, ttl}      │
   │                                 │<──────────────────────────────│
   │  4. CHALLENGE                  │                               │
   │  {nonce, timestamp, ttl}       │                               │
   │<────────────────────────────────│                               │
   │                                 │                               │
   │  5. Sign nonce with            │                               │
   │     private key                │                               │
   │                                 │                               │
   │  6. AUTH_RESPONSE              │                               │
   │  {device_id, signature}        │                               │
   │────────────────────────────────>│                               │
   │                                 │  7. VERIFY                    │
   │                                 │  {device_id, nonce, sig}      │
   │                                 │──────────────────────────────>│
   │                                 │                               │
   │                                 │  8. Verify signature against  │
   │                                 │     public key from blockchain│
   │                                 │                               │
   │                                 │  9. SESSION_KEY               │
   │                                 │  {key, expires_at}            │
   │                                 │<──────────────────────────────│
   │  10. SESSION_ESTABLISHED       │                               │
   │  {session_key_encrypted}       │                               │
   │<────────────────────────────────│                               │
```

**Security Requirements:**
- Nonce MUST be cryptographically random (256 bits)
- Nonce MUST have TTL of 60 seconds
- Nonce MUST be used only once (prevent replay attacks)
- Signature MUST use Ed25519
- Session key MUST be encrypted with device public key

---

#### FR-AUTH-002: Session Key Management

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-AUTH-002 |
| **Tên** | Session Key Management |
| **Ưu tiên** | P0 |
| **Mô tả** | Hệ thống SHALL quản lý vòng đời của session keys |

**Session Key Lifecycle:**

| State | Description | Duration |
|-------|-------------|----------|
| CREATED | Key generated | - |
| ACTIVE | In use for encryption | Max 1 hour |
| ROTATING | New key issued, old key valid | 5 minutes |
| EXPIRED | No longer valid | - |
| REVOKED | Manually invalidated | - |

**Key Rotation Process:**
```
Time ────────────────────────────────────────────────────────────>

│◄──────────── Session N (1 hour) ────────────►│
│                                              │
│  Key_N active                    │◄─ Rotation Window (5 min) ─►│
│                                  │                              │
│                                  │  Key_N valid                 │
│                                  │  Key_N+1 issued              │
│                                              │
│                                              │◄── Session N+1 ──►│
│                                              │  Key_N+1 active   │
```

**Requirements:**
- FR-AUTH-002.1: Session key MUST be 256-bit ChaCha20 key
- FR-AUTH-002.2: Session key MUST be rotated every 60 minutes
- FR-AUTH-002.3: System MUST support graceful key rotation (old key valid for 5 min)
- FR-AUTH-002.4: Session key metadata SHOULD be stored on blockchain
- FR-AUTH-002.5: System MUST immediately revoke all keys on device deactivation

---

#### FR-AUTH-003: User Authentication

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-AUTH-003 |
| **Tên** | User Authentication |
| **Ưu tiên** | P0 |
| **Mô tả** | Hệ thống SHALL xác thực người dùng (admin, operator) |

**Authentication Methods:**
| Method | Description | Use Case |
|--------|-------------|----------|
| Email/Password | Traditional credentials | Web/Mobile login |
| API Key | Long-lived token | Developer API access |
| OAuth 2.0 | Third-party identity | SSO integration |

**JWT Token Structure:**
```json
{
  "header": {
    "alg": "RS256",
    "typ": "JWT"
  },
  "payload": {
    "sub": "user_uuid",
    "email": "user@example.com",
    "org_id": "org_uuid",
    "roles": ["admin", "operator"],
    "permissions": ["device:read", "device:write", "policy:manage"],
    "iat": 1705752000,
    "exp": 1705755600,
    "jti": "unique_token_id"
  }
}
```

**Token Lifecycle:**
| Token Type | Duration | Refresh |
|------------|----------|---------|
| Access Token | 15 minutes | Via refresh token |
| Refresh Token | 7 days | Re-authentication |
| API Key | 1 year | Manual regeneration |

---

### 3.3 Module: Encryption

#### FR-ENC-001: Message Encryption

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-ENC-001 |
| **Tên** | Message Encryption |
| **Ưu tiên** | P0 |
| **Mô tả** | Hệ thống SHALL mã hóa tất cả messages giữa device và Edge Server |

**Encryption Algorithm: ChaCha20-Poly1305**

| Property | Value |
|----------|-------|
| Algorithm | ChaCha20-Poly1305 (RFC 8439) |
| Key size | 256 bits |
| Nonce size | 96 bits |
| Tag size | 128 bits |
| Mode | AEAD |

**Message Format:**
```
┌───────────────────────────────────────────────────────────────────┐
│                      ENCRYPTED MESSAGE FORMAT                     │
├───────────────────────────────────────────────────────────────────┤
│                                                                    │
│  ┌──────────┬─────────────────────────────────────┬─────────────┐ │
│  │  Nonce   │           Ciphertext                │    Tag      │ │
│  │ (12 bytes)│        (variable length)           │ (16 bytes)  │ │
│  └──────────┴─────────────────────────────────────┴─────────────┘ │
│                                                                    │
│  Total = 12 + len(plaintext) + 16 bytes                           │
│                                                                    │
├───────────────────────────────────────────────────────────────────┤
│  Associated Data (AAD):                                           │
│  • device_id (16 bytes)                                           │
│  • timestamp (8 bytes)                                            │
│  • message_type (2 bytes)                                         │
│                                                                    │
└───────────────────────────────────────────────────────────────────┘
```

**Requirements:**
- FR-ENC-001.1: Nonce MUST be unique per message (counter-based)
- FR-ENC-001.2: AAD MUST include device_id to prevent cross-device attacks
- FR-ENC-001.3: Timestamp MUST be within 5 minutes of server time
- FR-ENC-001.4: Failed decryption MUST be logged as security event

---

#### FR-ENC-002: Key Derivation

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-ENC-002 |
| **Tên** | Key Derivation |
| **Ưu tiên** | P0 |
| **Mô tả** | Hệ thống SHALL sử dụng HKDF để derive các keys chuyên dụng |

**Key Hierarchy:**
```
                    Master Key (256-bit)
                           │
                           │ HKDF-Extract
                           ▼
                    Pseudo-Random Key
                           │
           ┌───────────────┼───────────────┐
           │               │               │
           ▼               ▼               ▼
      Session Key    Authentication    Control Key
      (encryption)   Key (HMAC)        (key rotation)
```

**HKDF Parameters:**
| Parameter | Value |
|-----------|-------|
| Hash | SHA-256 |
| IKM | Session key from authentication |
| Salt | device_id \|\| timestamp |
| Info | "session" \| "auth" \| "control" |
| Output length | 32 bytes |

---

### 3.4 Module: Access Control (HoBAC)

#### FR-AC-001: Policy Definition

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-AC-001 |
| **Tên** | Policy Definition |
| **Ưu tiên** | P0 |
| **Mô tả** | Hệ thống SHALL cho phép định nghĩa policies kiểm soát truy cập |

**Policy Schema:**
```json
{
  "id": "policy_uuid",
  "name": "Sensor Read Access",
  "description": "Allow operators to read sensor data",
  "version": 1,
  "status": "active",
  "effect": "allow",
  "subjects": {
    "roles": ["operator"],
    "users": [],
    "groups": ["monitoring-team"]
  },
  "resources": {
    "types": ["sensor"],
    "ids": [],
    "tags": {"location": "floor-1"},
    "patterns": ["sensor-temp-*"]
  },
  "actions": ["read", "subscribe"],
  "conditions": {
    "time": {
      "days": ["mon", "tue", "wed", "thu", "fri"],
      "hours": {"start": "08:00", "end": "18:00"},
      "timezone": "Asia/Ho_Chi_Minh"
    },
    "ip": {
      "whitelist": ["10.0.0.0/8", "192.168.1.0/24"]
    },
    "mfa": false
  },
  "priority": 100,
  "created_at": "2024-01-20T10:00:00Z",
  "created_by": "admin_uuid"
}
```

**Policy Fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | UUID | Auto | Unique identifier |
| name | string | Yes | Human-readable name |
| effect | enum | Yes | "allow" or "deny" |
| subjects | object | Yes | Who this policy applies to |
| resources | object | Yes | What resources are controlled |
| actions | string[] | Yes | What operations are permitted |
| conditions | object | No | Additional constraints |
| priority | number | No | Higher = evaluated first |

---

#### FR-AC-002: Policy Evaluation

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-AC-002 |
| **Tên** | Policy Evaluation |
| **Ưu tiên** | P0 |
| **Mô tả** | Hệ thống SHALL đánh giá policies khi có access request |

**Evaluation Algorithm:**
```
FUNCTION evaluate_access(subject, resource, action, context):
    
    # 1. Find applicable policies
    policies = find_policies(subject, resource, action)
    
    # 2. Sort by priority (descending)
    policies = sort_by_priority(policies)
    
    # 3. Evaluate each policy
    FOR policy IN policies:
        IF matches_conditions(policy, context):
            IF policy.effect == "deny":
                RETURN DENY  # Deny takes precedence
            ELSE:
                allow_found = TRUE
    
    # 4. Default deny if no allow policy found
    IF allow_found:
        RETURN ALLOW
    ELSE:
        RETURN DENY
    
    # 5. Log decision
    audit_log(subject, resource, action, decision)
```

**Conflict Resolution Rules:**
1. Explicit DENY always wins over ALLOW
2. More specific policy wins over general
3. Higher priority wins when equal specificity
4. If still tied, DENY

---

#### FR-AC-003: Hierarchy Inheritance

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-AC-003 |
| **Tên** | Hierarchy Inheritance |
| **Ưu tiên** | P1 |
| **Mô tả** | Hệ thống SHALL hỗ trợ kế thừa policies theo hierarchy |

**Hierarchy Model:**
```
Organization
    │
    ├── Department A
    │       │
    │       ├── Team A1
    │       │     └── Device Group 1
    │       │           ├── Device 1
    │       │           └── Device 2
    │       │
    │       └── Team A2
    │             └── Device Group 2
    │
    └── Department B
            └── ...
```

**Inheritance Rules:**
- Child nodes inherit policies from parent
- Child can override parent policies (more specific)
- Deny at any level propagates down (unless explicitly overridden)

---

### 3.5 Module: Edge Server

#### FR-EDGE-001: Device Connection Management

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-EDGE-001 |
| **Tên** | Device Connection Management |
| **Ưu tiên** | P0 |
| **Mô tả** | Edge Server SHALL quản lý kết nối từ các IoT devices |

**Connection Lifecycle:**
```
         ┌─────────┐
         │ INITIAL │
         └────┬────┘
              │ connect()
              ▼
         ┌─────────┐
         │CONNECTED│
         └────┬────┘
              │ authenticate()
              ▼
         ┌─────────┐     timeout/error     ┌──────────────┐
         │  AUTH   │─────────────────────>│ DISCONNECTED │
         └────┬────┘                       └──────────────┘
              │ success                           ▲
              ▼                                   │
         ┌─────────┐     disconnect()             │
         │ ACTIVE  │──────────────────────────────┘
         └────┬────┘
              │ key_rotation()
              ▼
         ┌─────────┐
         │ROTATING │
         └────┬────┘
              │ complete
              ▼
         ┌─────────┐
         │ ACTIVE  │
         └─────────┘
```

**Requirements:**
- FR-EDGE-001.1: SHALL support at least 1,000 concurrent connections per Edge Server
- FR-EDGE-001.2: SHALL implement connection pooling
- FR-EDGE-001.3: SHALL detect and close idle connections after 5 minutes
- FR-EDGE-001.4: SHALL support graceful reconnection

---

#### FR-EDGE-002: Protocol Support

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-EDGE-002 |
| **Tên** | Protocol Support |
| **Ưu tiên** | P0 |
| **Mô tả** | Edge Server SHALL hỗ trợ các protocols IoT phổ biến |

**Supported Protocols:**

| Protocol | Port | Transport | Use Case |
|----------|------|-----------|----------|
| CoAP | 5683 | UDP | Constrained devices |
| MQTT | 1883/8883 | TCP | Pub/sub messaging |
| HTTP/2 | 8080/8443 | TCP | RESTful API |
| WebSocket | 8080 | TCP | Real-time bidirectional |

**Protocol Mapping:**
```
┌─────────────────────────────────────────────────────────────────┐
│                    EDGE SERVER PROTOCOL GATEWAY                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────┐  ┌──────┐  ┌──────┐  ┌───────────┐                   │
│  │ CoAP │  │ MQTT │  │ HTTP │  │ WebSocket │                   │
│  └──┬───┘  └──┬───┘  └──┬───┘  └─────┬─────┘                   │
│     │         │         │            │                          │
│     └─────────┴────┬────┴────────────┘                          │
│                    │                                             │
│                    ▼                                             │
│           ┌────────────────┐                                    │
│           │ Protocol       │                                    │
│           │ Adapter Layer  │                                    │
│           └───────┬────────┘                                    │
│                   │                                              │
│                   ▼                                              │
│           ┌────────────────┐                                    │
│           │ Unified        │                                    │
│           │ Message Format │                                    │
│           └───────┬────────┘                                    │
│                   │                                              │
│                   ▼                                              │
│           ┌────────────────┐                                    │
│           │ Core           │                                    │
│           │ Processing     │                                    │
│           └────────────────┘                                    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

### 3.6 Module: Dashboard & Mobile App

#### FR-UI-001: Real-time Device Monitoring

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-UI-001 |
| **Tên** | Real-time Device Monitoring |
| **Ưu tiên** | P1 |
| **Mô tả** | Dashboard SHALL hiển thị trạng thái thiết bị real-time |

**Dashboard Components:**

| Component | Description | Update Frequency |
|-----------|-------------|------------------|
| Device Status Grid | List all devices with status | Real-time (WebSocket) |
| Connection Map | Geographic visualization | 30 seconds |
| Traffic Charts | Bytes in/out over time | 5 seconds |
| Alert Feed | Recent security events | Real-time |
| System Health | Backend/Edge metrics | 10 seconds |

**Filtering & Search:**
- Filter by: organization, device type, status, location, tags
- Search by: device name, ID, IP address
- Sort by: name, status, last seen, created date

---

#### FR-UI-002: Policy Management Interface

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-UI-002 |
| **Tên** | Policy Management Interface |
| **Ưu tiên** | P1 |
| **Mô tả** | Dashboard SHALL cung cấp giao diện quản lý policies |

**Features:**
- Visual policy editor with drag-drop
- Policy simulation/dry-run
- Version history and rollback
- Conflict detection
- Export/Import policies (JSON/YAML)

---

#### FR-UI-003: Mobile App Device Pairing

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | FR-UI-003 |
| **Tên** | Mobile App Device Pairing |
| **Ưu tiên** | P1 |
| **Mô tả** | Mobile App SHALL hỗ trợ ghép nối thiết bị qua QR code |

**QR Code Content:**
```json
{
  "v": 1,
  "device_id": "uuid",
  "public_key": "ed25519_pk...",
  "edge_server": "edge-01.iotverify.io",
  "ts": 1705752000,
  "sig": "signature..."
}
```

**Pairing Flow:**
```
1. User opens Mobile App
2. Navigate to "Add Device"
3. Scan QR code on device
4. App validates QR signature
5. App sends pairing request to Backend
6. Backend registers device
7. Device receives activation
8. Success confirmation shown
```

---

## 4. Yêu cầu phi chức năng

### 4.1 Hiệu năng (Performance)

#### NFR-PERF-001: Response Time

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-PERF-001 |
| **Mô tả** | Thời gian phản hồi của các API endpoints |

| Operation | Target (P50) | Target (P95) | Target (P99) |
|-----------|--------------|--------------|--------------|
| Authentication | 50ms | 100ms | 200ms |
| Encryption/Decryption | 5ms | 10ms | 20ms |
| Policy Evaluation | 10ms | 25ms | 50ms |
| Device Query (100 items) | 100ms | 200ms | 500ms |
| Blockchain Write | 30s | 45s | 60s |

---

#### NFR-PERF-002: Throughput

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-PERF-002 |
| **Mô tả** | Khả năng xử lý của hệ thống |

| Metric | Target | Measurement |
|--------|--------|-------------|
| API Requests | 10,000 req/s | Backend Server |
| Encrypted Messages | 50,000 msg/s | Edge Server |
| Concurrent Devices | 10,000 | Per Edge Server |
| Database Queries | 5,000 QPS | PostgreSQL |
| Cache Operations | 100,000 ops/s | Redis |

---

#### NFR-PERF-003: Resource Utilization

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-PERF-003 |
| **Mô tả** | Giới hạn sử dụng tài nguyên |

**Server Requirements:**

| Component | CPU | Memory | Disk | Network |
|-----------|-----|--------|------|---------|
| Backend Server | 4 cores | 8 GB | 100 GB SSD | 1 Gbps |
| Edge Server | 4 cores | 4 GB | 50 GB SSD | 1 Gbps |
| PostgreSQL | 4 cores | 16 GB | 500 GB SSD | 1 Gbps |
| Redis | 2 cores | 8 GB | 20 GB SSD | 1 Gbps |

**Device Requirements:**

| Device Type | RAM (min) | Flash (min) | CPU |
|-------------|-----------|-------------|-----|
| ESP32 | 64 KB | 256 KB | 160 MHz |
| ESP8266 | 32 KB | 128 KB | 80 MHz |
| Raspberry Pi | 256 MB | 1 GB | 1 GHz |

---

### 4.2 Độ tin cậy (Reliability)

#### NFR-REL-001: Availability

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-REL-001 |
| **Mô tả** | Độ sẵn sàng của hệ thống |

| Component | Target Uptime | Max Downtime/Month |
|-----------|---------------|-------------------|
| Backend API | 99.9% | 43 minutes |
| Edge Server | 99.95% | 22 minutes |
| Web Dashboard | 99.5% | 3.6 hours |
| Database | 99.99% | 4.3 minutes |

**Planned Maintenance Window:**
- Time: Sunday 02:00 - 06:00 UTC
- Frequency: Monthly
- Notice: 72 hours advance

---

#### NFR-REL-002: Fault Tolerance

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-REL-002 |
| **Mô tả** | Khả năng chịu lỗi |

**Requirements:**
- NFR-REL-002.1: System SHALL continue operating if one Edge Server fails
- NFR-REL-002.2: System SHALL use database replication with automatic failover
- NFR-REL-002.3: System SHALL queue messages when Backend is temporarily unavailable
- NFR-REL-002.4: System SHALL retry failed blockchain transactions with exponential backoff

**Recovery Time Objectives:**

| Failure Scenario | RTO | RPO |
|------------------|-----|-----|
| Single Edge Server | 30 seconds | 0 |
| Backend Server | 2 minutes | 0 |
| Database Primary | 5 minutes | 1 minute |
| Complete Region | 30 minutes | 5 minutes |

---

#### NFR-REL-003: Data Durability

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-REL-003 |
| **Mô tả** | Độ bền vững của dữ liệu |

**Requirements:**
- Data durability: 99.999999999% (11 nines)
- Daily automated backups retained for 30 days
- Point-in-time recovery capability (last 7 days)
- Cross-region backup replication

---

### 4.3 Bảo mật (Security)

#### NFR-SEC-001: Encryption Standards

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-SEC-001 |
| **Mô tả** | Chuẩn mã hóa bắt buộc |

| Purpose | Algorithm | Key Size |
|---------|-----------|----------|
| Device Communication | ChaCha20-Poly1305 | 256-bit |
| Data at Rest | AES-256-GCM | 256-bit |
| Key Exchange | X25519 | 256-bit |
| Digital Signature | Ed25519 | 256-bit |
| Password Hashing | Argon2id | N/A |
| TLS | TLS 1.3 | N/A |
| JWT Signing | RS256 | 2048-bit RSA |

---

#### NFR-SEC-002: Authentication Requirements

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-SEC-002 |
| **Mô tả** | Yêu cầu xác thực |

**Password Policy:**
- Minimum length: 12 characters
- Require: uppercase, lowercase, number, special character
- Password history: Last 10 passwords
- Max age: 90 days
- Lockout: 5 failed attempts → 15 minutes lockout

**Session Policy:**
- Access token TTL: 15 minutes
- Refresh token TTL: 7 days
- Idle timeout: 30 minutes
- Concurrent sessions: Max 5 per user

**Device Authentication:**
- Ed25519 signature required
- Challenge TTL: 60 seconds
- Max failed attempts: 10 → Device flagged for review

---

#### NFR-SEC-003: Audit Logging

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-SEC-003 |
| **Mô tả** | Yêu cầu ghi log kiểm toán |

**Events to Log:**

| Category | Events |
|----------|--------|
| Authentication | Login, logout, failed attempts, token refresh |
| Authorization | Access granted, access denied, policy changes |
| Device | Registration, activation, deactivation, key rotation |
| Admin | User management, configuration changes |
| Security | Suspicious activity, rate limit exceeded |

**Log Format:**
```json
{
  "timestamp": "2024-01-20T10:30:00.000Z",
  "event_id": "uuid",
  "event_type": "AUTH_LOGIN_SUCCESS",
  "actor": {
    "type": "user",
    "id": "user_uuid",
    "ip": "192.168.1.100",
    "user_agent": "Mozilla/5.0..."
  },
  "resource": {
    "type": "session",
    "id": "session_uuid"
  },
  "action": "create",
  "result": "success",
  "metadata": {
    "auth_method": "password",
    "mfa_used": false
  }
}
```

**Retention:**
- Security logs: 2 years
- Access logs: 1 year
- Debug logs: 30 days

---

#### NFR-SEC-004: Network Security

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-SEC-004 |
| **Mô tả** | Yêu cầu bảo mật mạng |

**Requirements:**
- All external traffic MUST use TLS 1.3
- Internal traffic SHOULD use mTLS
- Rate limiting: 100 requests/minute per IP
- DDoS protection enabled
- WAF rules for common attacks (OWASP Top 10)
- Network segmentation between components

---

### 4.4 Khả năng mở rộng (Scalability)

#### NFR-SCAL-001: Horizontal Scaling

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-SCAL-001 |
| **Mô tả** | Khả năng mở rộng ngang |

**Scaling Targets:**

| Load Level | Devices | Edge Servers | Backend Instances | DB Replicas |
|------------|---------|--------------|-------------------|-------------|
| Small | 1K | 1 | 2 | 1 |
| Medium | 10K | 3 | 4 | 2 |
| Large | 100K | 10 | 8 | 3 |
| Enterprise | 1M | 50 | 20 | 5 |

**Auto-Scaling Rules:**
```yaml
rules:
  - metric: cpu_utilization
    threshold: 70%
    action: scale_up
    cooldown: 5m
  
  - metric: request_latency_p95
    threshold: 500ms
    action: scale_up
    cooldown: 3m
  
  - metric: cpu_utilization
    threshold: 30%
    action: scale_down
    cooldown: 15m
```

---

#### NFR-SCAL-002: Database Scaling

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-SCAL-002 |
| **Mô tả** | Chiến lược mở rộng database |

**Strategies:**
1. **Read Replicas**: Scale read operations
2. **Connection Pooling**: PgBouncer for connection management
3. **Table Partitioning**: Partition by time for large tables
4. **Sharding**: Shard by organization_id (future)

**Partition Scheme:**
```sql
-- Device telemetry partitioned by month
CREATE TABLE device_telemetry (
    id UUID,
    device_id UUID,
    timestamp TIMESTAMPTZ,
    data JSONB
) PARTITION BY RANGE (timestamp);

CREATE TABLE device_telemetry_2024_01 
    PARTITION OF device_telemetry
    FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
```

---

### 4.5 Khả năng bảo trì (Maintainability)

#### NFR-MAINT-001: Code Quality

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-MAINT-001 |
| **Mô tả** | Tiêu chuẩn chất lượng code |

| Metric | Target | Tool |
|--------|--------|------|
| Code Coverage | > 80% | Jest, Cargo test |
| Cyclomatic Complexity | < 10 per function | ESLint, Clippy |
| Technical Debt Ratio | < 5% | SonarQube |
| Documentation Coverage | 100% public APIs | TypeDoc, rustdoc |
| Linting Pass | 100% | ESLint, Clippy |

---

#### NFR-MAINT-002: Deployment

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-MAINT-002 |
| **Mô tả** | Yêu cầu triển khai |

**Requirements:**
- Zero-downtime deployments
- Blue-green deployment support
- Automated rollback on failure
- Configuration via environment variables
- Docker containerization for all services
- Infrastructure as Code (Terraform/Pulumi)

---

### 4.6 Khả năng tương thích (Compatibility)

#### NFR-COMPAT-001: API Versioning

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-COMPAT-001 |
| **Mô tả** | Chiến lược versioning API |

**Versioning Strategy:**
- URL path versioning: `/api/v1/`, `/api/v2/`
- Support 2 versions concurrently
- Deprecation notice: 6 months before removal
- Breaking changes only in major versions

---

#### NFR-COMPAT-002: Browser Support

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | NFR-COMPAT-002 |
| **Mô tả** | Hỗ trợ trình duyệt cho Web Dashboard |

| Browser | Minimum Version |
|---------|-----------------|
| Chrome | 90+ |
| Firefox | 88+ |
| Safari | 14+ |
| Edge | 90+ |

---

## 5. Yêu cầu giao diện

### 5.1 Giao diện người dùng (User Interface)

#### IR-UI-001: Web Dashboard

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | IR-UI-001 |
| **Mô tả** | Yêu cầu giao diện Web Dashboard |

**Design Requirements:**
- Responsive design (1024px - 1920px primary)
- Dark mode support
- Accessibility: WCAG 2.1 Level AA
- Localization: English, Vietnamese
- Loading states for all async operations
- Error states with actionable messages

**Key Screens:**

| Screen | Purpose | Priority |
|--------|---------|----------|
| Login | User authentication | P0 |
| Dashboard | Overview and metrics | P0 |
| Devices | Device management | P0 |
| Device Detail | Single device view | P0 |
| Policies | Access control policies | P1 |
| Edge Servers | Edge server management | P1 |
| Settings | User and system settings | P1 |
| Audit Logs | Security event viewer | P1 |

---

#### IR-UI-002: Mobile App

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | IR-UI-002 |
| **Mô tả** | Yêu cầu giao diện Mobile App |

**Design Requirements:**
- iOS 14+ and Android 10+
- Native navigation patterns
- Biometric authentication support
- Push notifications
- Offline mode for critical features
- QR code scanning capability

---

### 5.2 Giao diện hệ thống (System Interface)

#### IR-SYS-001: Backend API

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | IR-SYS-001 |
| **Mô tả** | Đặc tả Backend REST API |

**API Conventions:**
- Base URL: `https://api.iotverify.io/v1`
- Content-Type: `application/json`
- Authentication: Bearer token
- Rate Limiting: Via `X-RateLimit-*` headers

**Standard Response Format:**
```json
// Success
{
  "success": true,
  "data": { ... },
  "meta": {
    "request_id": "uuid",
    "timestamp": "2024-01-20T10:00:00Z"
  }
}

// Error
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid device ID format",
    "details": [
      {
        "field": "device_id",
        "message": "Must be a valid UUID"
      }
    ]
  },
  "meta": {
    "request_id": "uuid",
    "timestamp": "2024-01-20T10:00:00Z"
  }
}
```

---

#### IR-SYS-002: Edge Server Protocol

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | IR-SYS-002 |
| **Mô tả** | Protocol giao tiếp với Edge Server |

**Message Types:**

| Type | Code | Direction | Description |
|------|------|-----------|-------------|
| AUTH_REQUEST | 0x01 | Device → Edge | Request authentication |
| AUTH_CHALLENGE | 0x02 | Edge → Device | Send challenge nonce |
| AUTH_RESPONSE | 0x03 | Device → Edge | Signed challenge |
| AUTH_SUCCESS | 0x04 | Edge → Device | Session established |
| AUTH_FAILURE | 0x05 | Edge → Device | Authentication failed |
| DATA | 0x10 | Bidirectional | Encrypted data payload |
| HEARTBEAT | 0x20 | Bidirectional | Keep-alive |
| KEY_ROTATION | 0x30 | Edge → Device | New session key |
| DISCONNECT | 0xFF | Bidirectional | Close connection |

---

#### IR-SYS-003: Blockchain Interface

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | IR-SYS-003 |
| **Mô tả** | Interface với Cardano Blockchain |

**Smart Contract Endpoints:**

| Contract | Function | Purpose |
|----------|----------|---------|
| IdentityRegistry | register_device | Register new device identity |
| IdentityRegistry | verify_device | Verify device exists |
| IdentityRegistry | revoke_device | Revoke device identity |
| SessionKeyRegistry | store_session | Store session key metadata |
| SessionKeyRegistry | validate_session | Verify session is valid |
| HoBACController | create_policy | Create access policy |
| HoBACController | evaluate_access | Check access permission |

---

### 5.3 Giao diện phần cứng (Hardware Interface)

#### IR-HW-001: IoT Device Interface

| Thuộc tính | Giá trị |
|------------|---------|
| **ID** | IR-HW-001 |
| **Mô tả** | Interface với thiết bị IoT |

**Supported Platforms:**

| Platform | Interface | SDK |
|----------|-----------|-----|
| ESP32 | C/C++ | esp-idf-iot-verify |
| ESP8266 | C/C++ | esp8266-iot-verify |
| Raspberry Pi | Python | rpi-iot-verify |
| Arduino | C++ | arduino-iot-verify |
| Generic Linux | C/Python | linux-iot-verify |

**SDK Functions:**
```c
// Initialization
iot_verify_init(config);

// Authentication
iot_verify_authenticate(device_id, private_key);

// Encrypted communication
iot_verify_send(data, length);
iot_verify_receive(buffer, max_length);

// Key management
iot_verify_on_key_rotation(callback);

// Cleanup
iot_verify_disconnect();
```

---

## 6. Ràng buộc thiết kế

### 6.1 Ràng buộc công nghệ

| ID | Ràng buộc | Lý do |
|----|-----------|-------|
| DC-001 | Backend MUST use Node.js 20+ | LTS support, performance |
| DC-002 | Edge Server MUST use Rust 1.75+ | Memory safety, performance |
| DC-003 | Database MUST use PostgreSQL 15+ | JSON support, reliability |
| DC-004 | Blockchain MUST use Cardano | eUTXO model, low fees |
| DC-005 | Encryption MUST use ChaCha20-Poly1305 | IoT optimization |

### 6.2 Ràng buộc quy trình

| ID | Ràng buộc | Lý do |
|----|-----------|-------|
| DC-006 | Code review required for all PRs | Quality assurance |
| DC-007 | All tests must pass before merge | CI/CD gate |
| DC-008 | Security scan on every build | Vulnerability detection |
| DC-009 | Documentation must accompany features | Maintainability |

### 6.3 Ràng buộc tuân thủ

| ID | Ràng buộc | Lý do |
|----|-----------|-------|
| DC-010 | GDPR compliance for EU users | Legal requirement |
| DC-011 | Data residency options | Enterprise requirement |
| DC-012 | Audit logs immutable | Compliance |

---

## 7. Ma trận truy vết yêu cầu

### 7.1 Business → Functional Requirements

| Business Req | Functional Requirements |
|--------------|------------------------|
| BR-001: Device Authentication | FR-DIM-001, FR-DIM-002, FR-AUTH-001 |
| BR-002: Secure Communication | FR-ENC-001, FR-ENC-002 |
| BR-003: Access Control | FR-AC-001, FR-AC-002, FR-AC-003 |
| BR-004: Real-time Monitoring | FR-UI-001 |
| BR-005: Scalability | NFR-SCAL-001, NFR-SCAL-002 |

### 7.2 Functional → Test Cases

| Functional Req | Test Cases |
|----------------|------------|
| FR-DIM-001 | TC-DIM-001-01 to TC-DIM-001-10 |
| FR-AUTH-001 | TC-AUTH-001-01 to TC-AUTH-001-15 |
| FR-ENC-001 | TC-ENC-001-01 to TC-ENC-001-08 |
| FR-AC-001 | TC-AC-001-01 to TC-AC-001-12 |

---

## 8. Phụ lục

### 8.1 Tài liệu tham khảo

| # | Document | Version |
|---|----------|---------|
| 1 | BRD - Business Requirements Document | 1.0.0 |
| 2 | RFC 8439 - ChaCha20-Poly1305 | - |
| 3 | RFC 8032 - Ed25519 | - |
| 4 | Cardano Developer Documentation | 2024 |
| 5 | OWASP IoT Security Guidelines | 2023 |

### 8.2 Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 0.1 | 2024-01-18 | Tech Lead | Initial draft |
| 0.2 | 2024-01-19 | Security Team | Security requirements |
| 1.0 | 2024-01-20 | All | Final review and approval |

---

*Tài liệu này được kiểm soát phiên bản. Vui lòng không in ra giấy.*
