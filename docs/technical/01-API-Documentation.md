# API Documentation

## IoT Verify Edge - REST API Reference

| Thông tin tài liệu | |
|-------------------|---|
| **Phiên bản** | 1.0.0 |
| **Ngày tạo** | 2024-01-22 |
| **Cập nhật lần cuối** | 2024-02-05 |
| **Base URL** | `https://api.iotverify.example.com/v1` |
| **Trạng thái** | Production |

---

## Mục lục

1. [Tổng quan API](#1-tổng-quan-api)
2. [Authentication](#2-authentication)
3. [Devices API](#3-devices-api)
4. [Policies API](#4-policies-api)
5. [Users API](#5-users-api)
6. [Organizations API](#6-organizations-api)
7. [Alerts API](#7-alerts-api)
8. [Telemetry API](#8-telemetry-api)
9. [Audit Logs API](#9-audit-logs-api)
10. [Error Handling](#10-error-handling)
11. [Rate Limiting](#11-rate-limiting)
12. [Versioning](#12-versioning)
13. [WebSocket API](#13-websocket-api)

---

## 1. Tổng quan API

### 1.1 Base URL

| Environment | URL |
|-------------|-----|
| Production | `https://api.iotverify.example.com/v1` |
| Staging | `https://api-staging.iotverify.example.com/v1` |
| Development | `http://localhost:3000/v1` |

### 1.2 Request Format

**Headers:**

| Header | Required | Description |
|--------|----------|-------------|
| `Authorization` | Yes (except public endpoints) | `Bearer <token>` |
| `Content-Type` | Yes (for POST/PUT/PATCH) | `application/json` |
| `X-Request-ID` | No | UUID for request tracing |
| `Accept-Language` | No | `vi`, `en` (default: `en`) |

**Example Request:**

```http
GET /v1/devices HTTP/1.1
Host: api.iotverify.example.com
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
X-Request-ID: 550e8400-e29b-41d4-a716-446655440000
```

### 1.3 Response Format

**Success Response:**

```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "request_id": "550e8400-e29b-41d4-a716-446655440000",
    "timestamp": "2024-01-22T14:30:00.000Z"
  }
}
```

**Paginated Response:**

```json
{
  "success": true,
  "data": [ ... ],
  "meta": {
    "request_id": "550e8400-e29b-41d4-a716-446655440000",
    "timestamp": "2024-01-22T14:30:00.000Z",
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 156,
      "total_pages": 8
    }
  }
}
```

**Error Response:**

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request parameters",
    "details": [
      {
        "field": "email",
        "message": "Email is required"
      }
    ]
  },
  "meta": {
    "request_id": "550e8400-e29b-41d4-a716-446655440000",
    "timestamp": "2024-01-22T14:30:00.000Z"
  }
}
```

### 1.4 HTTP Status Codes

| Code | Description | Usage |
|------|-------------|-------|
| 200 | OK | Successful GET, PUT, PATCH |
| 201 | Created | Successful POST (resource created) |
| 204 | No Content | Successful DELETE |
| 400 | Bad Request | Invalid request parameters |
| 401 | Unauthorized | Missing or invalid authentication |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Resource not found |
| 409 | Conflict | Resource already exists |
| 422 | Unprocessable Entity | Validation failed |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Server error |
| 503 | Service Unavailable | Service temporarily unavailable |

---

## 2. Authentication

### 2.1 User Login

Authenticate user với email/password.

```http
POST /auth/login
```

**Request Body:**

```json
{
  "email": "user@example.com",
  "password": "SecurePassword123!",
  "mfa_code": "123456"  // Optional, required if MFA enabled
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refresh_token": "dGhpcyBpcyBhIHJlZnJlc2ggdG9rZW4...",
    "token_type": "Bearer",
    "expires_in": 3600,
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "user@example.com",
      "first_name": "John",
      "last_name": "Doe",
      "role": "org_admin",
      "organization": {
        "id": "660e8400-e29b-41d4-a716-446655440000",
        "name": "Acme Corp",
        "slug": "acme-corp"
      },
      "mfa_enabled": true
    }
  }
}
```

**Error Responses:**

| Code | Error Code | Description |
|------|------------|-------------|
| 401 | INVALID_CREDENTIALS | Email or password incorrect |
| 401 | MFA_REQUIRED | MFA code required |
| 401 | INVALID_MFA_CODE | MFA code incorrect |
| 423 | ACCOUNT_LOCKED | Too many failed attempts |

---

### 2.2 Refresh Token

Lấy access token mới bằng refresh token.

```http
POST /auth/refresh
```

**Request Body:**

```json
{
  "refresh_token": "dGhpcyBpcyBhIHJlZnJlc2ggdG9rZW4..."
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expires_in": 3600
  }
}
```

---

### 2.3 Logout

Invalidate current session.

```http
POST /auth/logout
```

**Headers:** `Authorization: Bearer <token>`

**Response:**

```json
{
  "success": true,
  "data": {
    "message": "Logged out successfully"
  }
}
```

---

### 2.4 Device Authentication

Challenge-response authentication cho IoT devices.

#### 2.4.1 Get Challenge

```http
POST /auth/device/challenge
```

**Request Body:**

```json
{
  "device_id": "device-001"
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "challenge": "a1b2c3d4e5f6...",  // 32-byte hex string
    "timestamp": "2024-01-22T14:30:00.000Z",
    "ttl": 60  // seconds
  }
}
```

#### 2.4.2 Verify Signature

```http
POST /auth/device/verify
```

**Request Body:**

```json
{
  "device_id": "device-001",
  "challenge": "a1b2c3d4e5f6...",
  "signature": "ed25519_signature_hex..."
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "authenticated": true,
    "session_key": "encrypted_session_key_base64...",
    "expires_at": "2024-01-22T15:30:00.000Z"
  }
}
```

---

## 3. Devices API

### 3.1 List Devices

Lấy danh sách thiết bị.

```http
GET /devices
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | integer | 1 | Page number |
| `limit` | integer | 20 | Items per page (max: 100) |
| `status` | string | - | Filter by status: `active`, `inactive`, `pending` |
| `type` | string | - | Filter by device type |
| `search` | string | - | Search by name or device_uid |
| `tags` | string | - | Comma-separated tags |
| `sort` | string | `-created_at` | Sort field (prefix `-` for DESC) |

**Example:**

```http
GET /devices?status=active&type=sensor&page=1&limit=20&sort=-last_seen_at
```

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "device_uid": "device-001",
      "name": "Temperature Sensor - Floor 1",
      "status": "active",
      "device_type": "sensor",
      "firmware_version": "1.2.3",
      "last_seen_at": "2024-01-22T14:25:00.000Z",
      "created_at": "2024-01-15T10:00:00.000Z",
      "tags": ["floor:1", "building:A"],
      "is_online": true
    }
    // ... more devices
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 156,
      "total_pages": 8
    }
  }
}
```

---

### 3.2 Get Device

Lấy thông tin chi tiết của một thiết bị.

```http
GET /devices/:id
```

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "device_uid": "device-001",
    "name": "Temperature Sensor - Floor 1",
    "description": "Main temperature sensor for Floor 1",
    "status": "active",
    "device_type": "sensor",
    "public_key": "ed25519_public_key_hex...",
    "blockchain_tx_hash": "cardano_tx_hash...",
    "blockchain_status": "confirmed",
    "firmware_version": "1.2.3",
    "hardware_version": "2.0",
    "manufacturer": "Acme Sensors",
    "model": "TMP-100",
    "last_ip_address": "192.168.1.100",
    "last_seen_at": "2024-01-22T14:25:00.000Z",
    "metadata": {
      "sensor_type": "temperature",
      "measurement_unit": "celsius"
    },
    "tags": ["floor:1", "building:A"],
    "location": {
      "latitude": 10.8231,
      "longitude": 106.6297,
      "building": "Factory A",
      "floor": 1
    },
    "created_at": "2024-01-15T10:00:00.000Z",
    "updated_at": "2024-01-22T14:25:00.000Z",
    "activated_at": "2024-01-15T11:00:00.000Z",
    "organization": {
      "id": "660e8400-e29b-41d4-a716-446655440000",
      "name": "Acme Corp"
    },
    "current_session": {
      "edge_server": "edge-01.iotverify.example.com",
      "connected_at": "2024-01-22T08:00:00.000Z",
      "protocol": "tcp"
    }
  }
}
```

---

### 3.3 Register Device

Đăng ký thiết bị mới.

```http
POST /devices
```

**Request Body:**

```json
{
  "device_uid": "device-001",
  "name": "Temperature Sensor - Floor 1",
  "description": "Main temperature sensor for Floor 1",
  "device_type": "sensor",
  "public_key": "ed25519_public_key_hex...",
  "firmware_version": "1.2.3",
  "hardware_version": "2.0",
  "manufacturer": "Acme Sensors",
  "model": "TMP-100",
  "metadata": {
    "sensor_type": "temperature",
    "measurement_unit": "celsius"
  },
  "tags": ["floor:1", "building:A"],
  "location": {
    "latitude": 10.8231,
    "longitude": 106.6297,
    "building": "Factory A",
    "floor": 1
  }
}
```

**Required Fields:**

| Field | Type | Constraints |
|-------|------|-------------|
| `device_uid` | string | Unique, 1-64 chars |
| `name` | string | 1-255 chars |
| `device_type` | string | `sensor`, `actuator`, `gateway`, `controller`, `camera`, `other` |
| `public_key` | string | 64 hex chars (32 bytes Ed25519) |

**Response (201 Created):**

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "device_uid": "device-001",
    "name": "Temperature Sensor - Floor 1",
    "status": "pending",
    "blockchain_status": "pending",
    "activation_token": "act_token_abc123...",
    "activation_token_expires_at": "2024-01-23T14:30:00.000Z",
    "created_at": "2024-01-22T14:30:00.000Z"
  }
}
```

---

### 3.4 Update Device

Cập nhật thông tin thiết bị.

```http
PUT /devices/:id
```

**Request Body:**

```json
{
  "name": "Temperature Sensor - Floor 1 (Updated)",
  "description": "Updated description",
  "metadata": {
    "sensor_type": "temperature",
    "calibration_date": "2024-01-20"
  },
  "tags": ["floor:1", "building:A", "calibrated"],
  "location": {
    "latitude": 10.8231,
    "longitude": 106.6297,
    "zone": "Production Line 1"
  }
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "Temperature Sensor - Floor 1 (Updated)",
    "updated_at": "2024-01-22T14:35:00.000Z"
    // ... full device object
  }
}
```

---

### 3.5 Activate Device

Kích hoạt thiết bị sau khi đăng ký.

```http
POST /devices/:id/activate
```

**Request Body:**

```json
{
  "activation_token": "act_token_abc123..."
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "status": "active",
    "activated_at": "2024-01-22T14:40:00.000Z",
    "blockchain_tx_hash": "cardano_tx_hash...",
    "blockchain_status": "submitted"
  }
}
```

---

### 3.6 Deactivate Device

Vô hiệu hóa thiết bị.

```http
POST /devices/:id/deactivate
```

**Request Body:**

```json
{
  "reason": "Device retired from service"
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "status": "inactive",
    "deactivated_at": "2024-01-22T14:45:00.000Z"
  }
}
```

---

### 3.7 Delete Device

Xóa thiết bị (soft delete).

```http
DELETE /devices/:id
```

**Response:** `204 No Content`

---

### 3.8 Get Device Sessions

Lấy lịch sử sessions của thiết bị.

```http
GET /devices/:id/sessions
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | integer | 1 | Page number |
| `limit` | integer | 20 | Items per page |
| `status` | string | - | Filter by status: `active`, `expired`, `revoked` |

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": "770e8400-e29b-41d4-a716-446655440000",
      "edge_server_id": "edge-01",
      "ip_address": "192.168.1.100",
      "protocol": "tcp",
      "status": "active",
      "connected_at": "2024-01-22T08:00:00.000Z",
      "last_activity_at": "2024-01-22T14:25:00.000Z",
      "expires_at": "2024-01-22T15:00:00.000Z",
      "messages_sent": 1523,
      "messages_received": 45,
      "rotation_count": 6
    }
    // ... more sessions
  ]
}
```

---

## 4. Policies API

### 4.1 List Policies

Lấy danh sách policies.

```http
GET /policies
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | integer | 1 | Page number |
| `limit` | integer | 20 | Items per page |
| `active` | boolean | - | Filter by active status |
| `effect` | string | - | Filter by effect: `allow`, `deny` |
| `search` | string | - | Search by name |

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": "880e8400-e29b-41d4-a716-446655440000",
      "name": "Operators can read all sensors",
      "description": "Allow operators to read data from all sensor devices",
      "effect": "allow",
      "priority": 100,
      "active": true,
      "inheritable": true,
      "subjects": [
        { "type": "role", "value": "operator" }
      ],
      "resources": [
        { "type": "device_type", "value": "sensor" }
      ],
      "actions": ["read", "list"],
      "conditions": [
        {
          "type": "time",
          "operator": "between",
          "value": { "start": "09:00", "end": "18:00" }
        }
      ],
      "created_at": "2024-01-15T10:00:00.000Z",
      "updated_at": "2024-01-22T14:00:00.000Z"
    }
    // ... more policies
  ]
}
```

---

### 4.2 Create Policy

Tạo policy mới.

```http
POST /policies
```

**Request Body:**

```json
{
  "name": "Operators can read all sensors",
  "description": "Allow operators to read data from all sensor devices",
  "effect": "allow",
  "priority": 100,
  "inheritable": true,
  "subjects": [
    { "type": "role", "value": "operator" },
    { "type": "user", "value": "550e8400-e29b-41d4-a716-446655440000" }
  ],
  "resources": [
    { "type": "device_type", "value": "sensor" },
    { "type": "tag", "value": "floor:1" }
  ],
  "actions": ["read", "list"],
  "conditions": [
    {
      "type": "time",
      "operator": "between",
      "value": {
        "start": "09:00",
        "end": "18:00",
        "timezone": "Asia/Ho_Chi_Minh"
      }
    },
    {
      "type": "ip",
      "operator": "in",
      "value": ["192.168.1.0/24"]
    }
  ]
}
```

**Subject Types:**

| Type | Description |
|------|-------------|
| `role` | User role (super_admin, org_admin, operator, etc.) |
| `user` | Specific user ID |
| `group` | User group ID |
| `device` | Device ID (for device-to-device access) |

**Resource Types:**

| Type | Description |
|------|-------------|
| `device` | Specific device ID |
| `device_type` | Device type (sensor, actuator, etc.) |
| `tag` | Device tag |
| `all` | All resources (`*`) |

**Condition Types:**

| Type | Operators | Value |
|------|-----------|-------|
| `time` | `between`, `not_between` | `{start, end, timezone}` |
| `ip` | `in`, `not_in` | Array of CIDR ranges |
| `mfa` | `eq` | boolean |
| `location` | `in`, `not_in` | Array of location codes |

---

### 4.3 Test Policy (Dry Run)

Kiểm tra policy với request mẫu.

```http
POST /policies/:id/test
```

**Request Body:**

```json
{
  "subject": {
    "type": "user",
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "roles": ["operator"]
  },
  "resource": {
    "type": "device",
    "id": "660e8400-e29b-41d4-a716-446655440000",
    "device_type": "sensor",
    "tags": ["floor:1"]
  },
  "action": "read",
  "context": {
    "timestamp": "2024-01-22T10:30:00.000Z",
    "ip_address": "192.168.1.50",
    "mfa_verified": true
  }
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "allowed": true,
    "matched_policy": {
      "id": "880e8400-e29b-41d4-a716-446655440000",
      "name": "Operators can read all sensors",
      "effect": "allow"
    },
    "evaluation_details": {
      "subjects_matched": true,
      "resources_matched": true,
      "actions_matched": true,
      "conditions_matched": true,
      "matched_conditions": [
        { "type": "time", "result": true },
        { "type": "ip", "result": true }
      ]
    },
    "evaluation_time_ms": 3
  }
}
```

---

## 5. Users API

### 5.1 List Users

```http
GET /users
```

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "user@example.com",
      "first_name": "John",
      "last_name": "Doe",
      "role": "org_admin",
      "status": "active",
      "mfa_enabled": true,
      "last_login_at": "2024-01-22T08:00:00.000Z",
      "created_at": "2024-01-01T00:00:00.000Z"
    }
  ]
}
```

---

### 5.2 Create User

```http
POST /users
```

**Request Body:**

```json
{
  "email": "newuser@example.com",
  "password": "SecurePassword123!",
  "first_name": "Jane",
  "last_name": "Smith",
  "role": "operator",
  "send_invite_email": true
}
```

---

### 5.3 Update User

```http
PUT /users/:id
```

**Request Body:**

```json
{
  "first_name": "Jane",
  "last_name": "Smith-Updated",
  "role": "org_admin"
}
```

---

### 5.4 Delete User

```http
DELETE /users/:id
```

---

### 5.5 Change Password

```http
POST /users/:id/change-password
```

**Request Body:**

```json
{
  "current_password": "OldPassword123!",
  "new_password": "NewSecurePassword456!"
}
```

---

### 5.6 Enable MFA

```http
POST /users/:id/mfa/enable
```

**Response:**

```json
{
  "success": true,
  "data": {
    "secret": "JBSWY3DPEHPK3PXP",
    "qr_code_url": "otpauth://totp/IoTVerify:user@example.com?secret=...",
    "backup_codes": [
      "A1B2-C3D4",
      "E5F6-G7H8",
      // ... 8 more codes
    ]
  }
}
```

---

## 6. Organizations API

### 6.1 Get Organization

```http
GET /organizations/:id
```

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "660e8400-e29b-41d4-a716-446655440000",
    "name": "Acme Corp",
    "slug": "acme-corp",
    "description": "Industrial automation company",
    "plan": "professional",
    "device_limit": 1000,
    "settings": {
      "timezone": "Asia/Ho_Chi_Minh",
      "language": "vi",
      "notifications": {
        "email": true,
        "sms": false
      }
    },
    "statistics": {
      "total_devices": 156,
      "active_devices": 142,
      "total_users": 12
    },
    "created_at": "2024-01-01T00:00:00.000Z"
  }
}
```

---

### 6.2 Update Organization Settings

```http
PATCH /organizations/:id/settings
```

**Request Body:**

```json
{
  "timezone": "Asia/Ho_Chi_Minh",
  "notifications": {
    "email": true,
    "sms": true,
    "webhook_url": "https://hooks.example.com/alerts"
  },
  "security": {
    "require_mfa": true,
    "session_timeout_minutes": 30
  }
}
```

---

### 6.3 Get Organization Hierarchy

```http
GET /organizations/:id/hierarchy
```

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "660e8400-e29b-41d4-a716-446655440000",
    "name": "Acme Corp",
    "level": 0,
    "children": [
      {
        "id": "770e8400-e29b-41d4-a716-446655440001",
        "name": "Factory A",
        "level": 1,
        "children": [
          {
            "id": "880e8400-e29b-41d4-a716-446655440002",
            "name": "Production Line 1",
            "level": 2,
            "children": [],
            "device_count": 45
          }
        ],
        "device_count": 89
      },
      {
        "id": "770e8400-e29b-41d4-a716-446655440003",
        "name": "Factory B",
        "level": 1,
        "children": [],
        "device_count": 67
      }
    ],
    "device_count": 156
  }
}
```

---

## 7. Alerts API

### 7.1 List Alerts

```http
GET /alerts
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | integer | 1 | Page number |
| `limit` | integer | 20 | Items per page |
| `status` | string | - | `open`, `acknowledged`, `resolved` |
| `severity` | string | - | `critical`, `high`, `medium`, `low`, `info` |
| `device_id` | string | - | Filter by device |
| `from` | datetime | - | Start time (ISO 8601) |
| `to` | datetime | - | End time (ISO 8601) |

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": "990e8400-e29b-41d4-a716-446655440000",
      "type": "device_offline",
      "severity": "high",
      "title": "Device Offline",
      "message": "Device 'Temperature Sensor - Floor 1' has been offline for more than 5 minutes",
      "status": "open",
      "device": {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "name": "Temperature Sensor - Floor 1"
      },
      "context": {
        "last_seen_at": "2024-01-22T14:20:00.000Z",
        "offline_duration_seconds": 300
      },
      "created_at": "2024-01-22T14:25:00.000Z"
    }
  ]
}
```

---

### 7.2 Acknowledge Alert

```http
POST /alerts/:id/acknowledge
```

**Request Body:**

```json
{
  "note": "Investigating the issue"
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "990e8400-e29b-41d4-a716-446655440000",
    "status": "acknowledged",
    "acknowledged_at": "2024-01-22T14:30:00.000Z",
    "acknowledged_by": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "email": "operator@example.com"
    }
  }
}
```

---

### 7.3 Resolve Alert

```http
POST /alerts/:id/resolve
```

**Request Body:**

```json
{
  "resolution_note": "Device has been restarted and is back online"
}
```

---

## 8. Telemetry API

### 8.1 Get Device Telemetry

```http
GET /devices/:id/telemetry
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `metrics` | string | - | Comma-separated metric names |
| `from` | datetime | -1h | Start time (ISO 8601) |
| `to` | datetime | now | End time (ISO 8601) |
| `interval` | string | `auto` | Aggregation interval: `1m`, `5m`, `1h`, `1d` |
| `aggregation` | string | `avg` | `avg`, `min`, `max`, `sum`, `count` |

**Example:**

```http
GET /devices/550e.../telemetry?metrics=temperature,humidity&from=2024-01-22T00:00:00Z&interval=1h
```

**Response:**

```json
{
  "success": true,
  "data": {
    "device_id": "550e8400-e29b-41d4-a716-446655440000",
    "from": "2024-01-22T00:00:00.000Z",
    "to": "2024-01-22T14:00:00.000Z",
    "interval": "1h",
    "metrics": {
      "temperature": [
        { "time": "2024-01-22T00:00:00.000Z", "value": 24.5, "min": 23.8, "max": 25.2, "count": 3600 },
        { "time": "2024-01-22T01:00:00.000Z", "value": 24.2, "min": 23.5, "max": 24.8, "count": 3600 },
        // ... more data points
      ],
      "humidity": [
        { "time": "2024-01-22T00:00:00.000Z", "value": 55.2, "min": 52.0, "max": 58.5, "count": 3600 },
        // ... more data points
      ]
    }
  }
}
```

---

### 8.2 Get Latest Values

```http
GET /devices/:id/telemetry/latest
```

**Response:**

```json
{
  "success": true,
  "data": {
    "device_id": "550e8400-e29b-41d4-a716-446655440000",
    "timestamp": "2024-01-22T14:25:30.000Z",
    "metrics": {
      "temperature": {
        "value": 25.5,
        "unit": "celsius",
        "quality": 192
      },
      "humidity": {
        "value": 58.2,
        "unit": "percent",
        "quality": 192
      }
    }
  }
}
```

---

## 9. Audit Logs API

### 9.1 List Audit Logs

```http
GET /audit/logs
```

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | integer | 1 | Page number |
| `limit` | integer | 50 | Items per page (max: 200) |
| `entity_type` | string | - | Filter by entity type |
| `entity_id` | string | - | Filter by entity ID |
| `action` | string | - | Filter by action |
| `actor_id` | string | - | Filter by actor ID |
| `from` | datetime | -24h | Start time |
| `to` | datetime | now | End time |

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": "aa0e8400-e29b-41d4-a716-446655440000",
      "entity_type": "device",
      "entity_id": "550e8400-e29b-41d4-a716-446655440000",
      "action": "update",
      "actor_type": "user",
      "actor_id": "660e8400-e29b-41d4-a716-446655440000",
      "actor_email": "admin@example.com",
      "changes": {
        "name": {
          "old": "Temperature Sensor",
          "new": "Temperature Sensor - Floor 1"
        }
      },
      "ip_address": "192.168.1.50",
      "user_agent": "Mozilla/5.0...",
      "created_at": "2024-01-22T14:30:00.000Z"
    }
  ]
}
```

---

## 10. Error Handling

### 10.1 Error Codes

| Error Code | HTTP Status | Description |
|------------|-------------|-------------|
| `VALIDATION_ERROR` | 400 | Invalid request parameters |
| `INVALID_JSON` | 400 | Malformed JSON body |
| `UNAUTHORIZED` | 401 | Missing or invalid token |
| `INVALID_CREDENTIALS` | 401 | Email/password incorrect |
| `TOKEN_EXPIRED` | 401 | Access token expired |
| `MFA_REQUIRED` | 401 | MFA code required |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `RESOURCE_NOT_FOUND` | 404 | Resource not found |
| `RESOURCE_EXISTS` | 409 | Resource already exists |
| `RATE_LIMIT_EXCEEDED` | 429 | Rate limit exceeded |
| `INTERNAL_ERROR` | 500 | Server error |
| `SERVICE_UNAVAILABLE` | 503 | Service unavailable |
| `BLOCKCHAIN_ERROR` | 503 | Blockchain operation failed |

### 10.2 Error Response Format

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request parameters",
    "details": [
      {
        "field": "email",
        "code": "required",
        "message": "Email is required"
      },
      {
        "field": "password",
        "code": "min_length",
        "message": "Password must be at least 8 characters"
      }
    ],
    "doc_url": "https://docs.iotverify.example.com/errors/VALIDATION_ERROR"
  },
  "meta": {
    "request_id": "550e8400-e29b-41d4-a716-446655440000",
    "timestamp": "2024-01-22T14:30:00.000Z"
  }
}
```

---

## 11. Rate Limiting

### 11.1 Rate Limits

| Endpoint | Limit | Window |
|----------|-------|--------|
| `POST /auth/login` | 5 requests | 1 minute |
| `POST /auth/device/*` | 10 requests | 1 minute |
| `GET /*` | 100 requests | 1 minute |
| `POST/PUT/PATCH/*` | 50 requests | 1 minute |
| `DELETE /*` | 20 requests | 1 minute |

### 11.2 Rate Limit Headers

```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1705924200
Retry-After: 45
```

### 11.3 Rate Limit Exceeded Response

```json
{
  "success": false,
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Too many requests. Please retry after 45 seconds.",
    "retry_after": 45
  }
}
```

---

## 12. Versioning

### 12.1 API Versioning Strategy

- Version trong URL: `/v1/`, `/v2/`
- Header version (optional): `X-API-Version: 2024-01-22`
- Deprecation notice qua headers

### 12.2 Deprecation Headers

```http
Deprecation: true
Sunset: Sat, 22 Jan 2025 00:00:00 GMT
Link: <https://api.iotverify.example.com/v2>; rel="successor-version"
```

---

## 13. WebSocket API

### 13.1 Connection

```javascript
const ws = new WebSocket('wss://api.iotverify.example.com/v1/ws', {
  headers: {
    'Authorization': 'Bearer <token>'
  }
});
```

### 13.2 Subscribe to Topics

```json
{
  "type": "subscribe",
  "topics": [
    "devices.status",
    "devices.550e8400-e29b-41d4-a716-446655440000.telemetry",
    "alerts.critical"
  ]
}
```

### 13.3 Receive Events

```json
{
  "type": "event",
  "topic": "devices.status",
  "data": {
    "device_id": "550e8400-e29b-41d4-a716-446655440000",
    "status": "offline",
    "last_seen_at": "2024-01-22T14:20:00.000Z"
  },
  "timestamp": "2024-01-22T14:25:00.000Z"
}
```

### 13.4 Unsubscribe

```json
{
  "type": "unsubscribe",
  "topics": ["devices.status"]
}
```

### 13.5 Heartbeat

```json
// Client sends
{ "type": "ping" }

// Server responds
{ "type": "pong", "timestamp": "2024-01-22T14:30:00.000Z" }
```

---

## Phụ lục

### A. Changelog

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2024-01-22 | Initial release |

### B. SDKs

| Language | Repository |
|----------|------------|
| JavaScript/TypeScript | `@iotverify/sdk-js` |
| Python | `iotverify-python` |
| Go | `github.com/iotverify/sdk-go` |
| Rust | `iotverify-rs` |

---

*Tài liệu này được tự động tạo và kiểm soát phiên bản.*
