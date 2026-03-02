# Database Design Document

## IoT Verify Edge - Hệ thống Xác thực và Ủy quyền Bảo mật cho IoT

| Thông tin tài liệu | |
|-------------------|---|
| **Phiên bản** | 1.0.0 |
| **Ngày tạo** | 2024-01-22 |
| **Cập nhật lần cuối** | 2024-02-05 |
| **Trạng thái** | Approved |
| **Database Engine** | PostgreSQL 15+ |
| **Cache Engine** | Redis 7+ |

---

## Mục lục

1. [Tổng quan](#1-tổng-quan)
2. [Kiến trúc dữ liệu](#2-kiến-trúc-dữ-liệu)
3. [Lược đồ cơ sở dữ liệu](#3-lược-đồ-cơ-sở-dữ-liệu)
4. [Chi tiết bảng](#4-chi-tiết-bảng)
5. [Redis Cache Design](#5-redis-cache-design)
6. [Indexes và Performance](#6-indexes-và-performance)
7. [Backup và Recovery](#7-backup-và-recovery)
8. [Phụ lục](#8-phụ-lục)

---

## 1. Tổng quan

### 1.1 Mục đích

Tài liệu này mô tả chi tiết thiết kế cơ sở dữ liệu cho hệ thống IoT Verify Edge, bao gồm:

- Cấu trúc bảng và quan hệ
- Data types và constraints
- Indexing strategy
- Caching strategy
- Backup và recovery procedures

### 1.2 Công nghệ sử dụng

| Component | Technology | Version | Purpose |
|-----------|------------|---------|---------|
| Primary Database | PostgreSQL | 15+ | ACID transactions, JSON support |
| Cache | Redis | 7+ | Session storage, rate limiting |
| Time-series | TimescaleDB | 2+ | Telemetry data (extension) |
| Search | PostgreSQL FTS | Built-in | Full-text search |

### 1.3 Design Principles

1. **Normalization**: 3NF cho core entities, denormalization cho read-heavy tables
2. **Partitioning**: Time-based partitioning cho telemetry data
3. **Soft Delete**: Sử dụng `deleted_at` thay vì hard delete
4. **Audit Trail**: Lưu lịch sử thay đổi cho sensitive data
5. **Encryption**: Encrypt sensitive fields at rest

---

## 2. Kiến trúc dữ liệu

### 2.1 Data Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        DATA ARCHITECTURE                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                    APPLICATION LAYER                             │    │
│  │                                                                   │    │
│  │   Backend Server    Edge Server    Web Dashboard    Mobile App   │    │
│  │         │                │               │              │         │    │
│  └─────────┼────────────────┼───────────────┼──────────────┼─────────┘    │
│            │                │               │              │              │
│            ▼                ▼               ▼              ▼              │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                    DATA ACCESS LAYER                             │    │
│  │                                                                   │    │
│  │  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐        │    │
│  │  │    Prisma     │  │  Redis Client │  │   Raw SQL     │        │    │
│  │  │     ORM       │  │               │  │  (Reports)    │        │    │
│  │  └───────┬───────┘  └───────┬───────┘  └───────┬───────┘        │    │
│  │          │                  │                  │                 │    │
│  └──────────┼──────────────────┼──────────────────┼─────────────────┘    │
│             │                  │                  │                      │
│             ▼                  ▼                  ▼                      │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                     STORAGE LAYER                                │    │
│  │                                                                   │    │
│  │   ┌─────────────────────────────────────────────────────────┐   │    │
│  │   │              PostgreSQL Cluster                          │   │    │
│  │   │   ┌──────────┐  ┌──────────┐  ┌──────────┐              │   │    │
│  │   │   │  Primary │  │ Replica  │  │ Replica  │              │   │    │
│  │   │   │          │──│   #1     │──│   #2     │              │   │    │
│  │   │   └──────────┘  └──────────┘  └──────────┘              │   │    │
│  │   │                                                          │   │    │
│  │   │   Databases:                                             │   │    │
│  │   │   • iot_verify_main    (Core data)                       │   │    │
│  │   │   • iot_verify_audit   (Audit logs)                      │   │    │
│  │   │   • iot_verify_ts      (Time-series, TimescaleDB)        │   │    │
│  │   └─────────────────────────────────────────────────────────┘   │    │
│  │                                                                   │    │
│  │   ┌─────────────────────────────────────────────────────────┐   │    │
│  │   │                 Redis Cluster                            │   │    │
│  │   │   ┌──────────┐  ┌──────────┐  ┌──────────┐              │   │    │
│  │   │   │  Master  │  │  Slave   │  │ Sentinel │              │   │    │
│  │   │   └──────────┘  └──────────┘  └──────────┘              │   │    │
│  │   │                                                          │   │    │
│  │   │   Databases:                                             │   │    │
│  │   │   • db0: Sessions & Tokens                               │   │    │
│  │   │   • db1: Rate Limiting                                   │   │    │
│  │   │   • db2: Real-time Device Status                         │   │    │
│  │   │   • db3: Pub/Sub Channels                                │   │    │
│  │   └─────────────────────────────────────────────────────────┘   │    │
│  │                                                                   │    │
│  └───────────────────────────────────────────────────────────────────┘    │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### 2.2 Data Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         DATA FLOW DIAGRAM                                │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌────────────┐                                                          │
│  │ IoT Device │                                                          │
│  └─────┬──────┘                                                          │
│        │ Telemetry Data                                                  │
│        ▼                                                                 │
│  ┌────────────┐     ┌───────────────┐     ┌────────────────┐            │
│  │Edge Server │────>│ Message Queue │────>│  Data Pipeline │            │
│  └────────────┘     └───────────────┘     └───────┬────────┘            │
│                                                    │                     │
│        ┌───────────────────────────────────────────┼──────────────┐     │
│        │                                           │              │      │
│        ▼                                           ▼              ▼      │
│  ┌────────────┐                           ┌────────────┐   ┌──────────┐ │
│  │   Redis    │                           │ PostgreSQL │   │TimescaleDB│
│  │  (Cache)   │                           │  (Core)    │   │   (TS)   │ │
│  │            │                           │            │   │          │ │
│  │• Sessions  │                           │• Devices   │   │• Metrics │ │
│  │• Status    │                           │• Policies  │   │• Events  │ │
│  │• Counters  │                           │• Users     │   │• Logs    │ │
│  └────────────┘                           └────────────┘   └──────────┘ │
│        │                                         │              │        │
│        │         ┌───────────────────────────────┘              │        │
│        │         │                                              │        │
│        ▼         ▼                                              ▼        │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                        API / Dashboard                            │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Lược đồ cơ sở dữ liệu

### 3.1 Entity Relationship Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      ENTITY RELATIONSHIP DIAGRAM                         │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│    ┌──────────────────┐           ┌──────────────────┐                  │
│    │   organizations  │           │      users       │                  │
│    ├──────────────────┤           ├──────────────────┤                  │
│    │ PK id            │◄─────────┐│ PK id            │                  │
│    │    name          │          ││ FK organization_id                  │
│    │    settings      │          ││    email         │                  │
│    │    parent_id     │──────────┘│    password_hash │                  │
│    │    created_at    │           │    role          │                  │
│    │    updated_at    │           │    created_at    │                  │
│    └────────┬─────────┘           └────────┬─────────┘                  │
│             │                              │                             │
│             │ 1:N                          │ 1:N                         │
│             ▼                              ▼                             │
│    ┌──────────────────┐           ┌──────────────────┐                  │
│    │     devices      │           │   user_sessions  │                  │
│    ├──────────────────┤           ├──────────────────┤                  │
│    │ PK id            │           │ PK id            │                  │
│    │ FK organization_id           │ FK user_id       │                  │
│    │    device_uid    │           │    token_hash    │                  │
│    │    name          │           │    ip_address    │                  │
│    │    public_key    │           │    user_agent    │                  │
│    │    status        │           │    expires_at    │                  │
│    │    device_type   │           │    created_at    │                  │
│    │    metadata      │           └──────────────────┘                  │
│    │    blockchain_tx │                                                  │
│    │    created_at    │                                                  │
│    │    updated_at    │                                                  │
│    └────────┬─────────┘                                                  │
│             │                                                            │
│             │ 1:N                                                        │
│             ▼                                                            │
│    ┌──────────────────┐           ┌──────────────────┐                  │
│    │ device_sessions  │           │   access_logs    │                  │
│    ├──────────────────┤           ├──────────────────┤                  │
│    │ PK id            │           │ PK id            │                  │
│    │ FK device_id     │           │ FK device_id     │                  │
│    │    session_key_h │           │    action        │                  │
│    │    edge_server   │           │    resource      │                  │
│    │    ip_address    │           │    decision      │                  │
│    │    connected_at  │           │    policy_id     │                  │
│    │    last_seen_at  │           │    context       │                  │
│    │    expires_at    │           │    created_at    │                  │
│    └──────────────────┘           └──────────────────┘                  │
│                                                                          │
│    ┌──────────────────┐           ┌──────────────────┐                  │
│    │    policies      │◄─────────┐│  policy_rules    │                  │
│    ├──────────────────┤          │├──────────────────┤                  │
│    │ PK id            │          ││ PK id            │                  │
│    │ FK organization_id          ││ FK policy_id     │────────┘         │
│    │    name          │          ││    subject_type  │                  │
│    │    description   │          ││    subject_id    │                  │
│    │    effect        │          ││    resource_type │                  │
│    │    priority      │          ││    resource_id   │                  │
│    │    inheritable   │          ││    actions       │                  │
│    │    conditions    │          ││    conditions    │                  │
│    │    active        │          │└──────────────────┘                  │
│    │    created_at    │          │                                       │
│    │    updated_at    │          │                                       │
│    └────────┬─────────┘          │                                       │
│             │                    │                                       │
│             │ M:N                │                                       │
│             ▼                    │                                       │
│    ┌──────────────────┐          │                                       │
│    │ policy_subjects  │──────────┘                                       │
│    ├──────────────────┤                                                  │
│    │ FK policy_id     │                                                  │
│    │    subject_type  │                                                  │
│    │    subject_id    │                                                  │
│    └──────────────────┘                                                  │
│                                                                          │
│    ┌──────────────────┐           ┌──────────────────┐                  │
│    │     alerts       │           │    audit_logs    │                  │
│    ├──────────────────┤           ├──────────────────┤                  │
│    │ PK id            │           │ PK id            │                  │
│    │ FK device_id     │           │    entity_type   │                  │
│    │ FK organization_id           │    entity_id     │                  │
│    │    severity      │           │    action        │                  │
│    │    type          │           │    actor_type    │                  │
│    │    message       │           │    actor_id      │                  │
│    │    context       │           │    changes       │                  │
│    │    status        │           │    ip_address    │                  │
│    │    acknowledged_ │           │    created_at    │                  │
│    │    resolved_at   │           └──────────────────┘                  │
│    │    created_at    │                                                  │
│    └──────────────────┘                                                  │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Chi tiết bảng

### 4.1 Table: organizations

Lưu thông tin tổ chức với cấu trúc phân cấp (hierarchical).

```sql
CREATE TABLE organizations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(255) NOT NULL,
    slug            VARCHAR(255) UNIQUE NOT NULL,
    description     TEXT,
    parent_id       UUID REFERENCES organizations(id) ON DELETE SET NULL,
    settings        JSONB DEFAULT '{}',
    
    -- Billing & Subscription
    plan            VARCHAR(50) DEFAULT 'free',
    device_limit    INTEGER DEFAULT 10,
    
    -- Timestamps
    created_at      TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    deleted_at      TIMESTAMPTZ,
    
    -- Constraints
    CONSTRAINT org_name_length CHECK (char_length(name) >= 2),
    CONSTRAINT valid_plan CHECK (plan IN ('free', 'starter', 'professional', 'enterprise'))
);

-- Indexes
CREATE INDEX idx_org_parent ON organizations(parent_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_org_slug ON organizations(slug) WHERE deleted_at IS NULL;
CREATE INDEX idx_org_plan ON organizations(plan) WHERE deleted_at IS NULL;
```

**Columns:**

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| id | UUID | NO | gen_random_uuid() | Primary key |
| name | VARCHAR(255) | NO | - | Organization name |
| slug | VARCHAR(255) | NO | - | URL-friendly identifier |
| description | TEXT | YES | - | Description |
| parent_id | UUID | YES | - | Parent org for hierarchy |
| settings | JSONB | NO | {} | Configuration settings |
| plan | VARCHAR(50) | NO | 'free' | Subscription plan |
| device_limit | INTEGER | NO | 10 | Max devices allowed |
| created_at | TIMESTAMPTZ | NO | NOW() | Creation timestamp |
| updated_at | TIMESTAMPTZ | NO | NOW() | Last update timestamp |
| deleted_at | TIMESTAMPTZ | YES | - | Soft delete timestamp |

**Settings JSON Schema:**

```json
{
  "timezone": "Asia/Ho_Chi_Minh",
  "language": "vi",
  "notifications": {
    "email": true,
    "sms": false,
    "webhook_url": null
  },
  "security": {
    "require_mfa": false,
    "session_timeout_minutes": 60,
    "ip_whitelist": []
  },
  "branding": {
    "logo_url": null,
    "primary_color": "#1976d2"
  }
}
```

---

### 4.2 Table: users

Lưu thông tin người dùng.

```sql
CREATE TABLE users (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    
    -- Authentication
    email               VARCHAR(255) NOT NULL,
    password_hash       VARCHAR(255) NOT NULL,
    email_verified      BOOLEAN DEFAULT FALSE,
    email_verified_at   TIMESTAMPTZ,
    
    -- Profile
    first_name          VARCHAR(100),
    last_name           VARCHAR(100),
    avatar_url          VARCHAR(500),
    phone               VARCHAR(20),
    
    -- Role & Permissions
    role                VARCHAR(50) NOT NULL DEFAULT 'operator',
    permissions         JSONB DEFAULT '[]',
    
    -- MFA
    mfa_enabled         BOOLEAN DEFAULT FALSE,
    mfa_secret          VARCHAR(255),
    mfa_backup_codes    TEXT[],
    
    -- Status
    status              VARCHAR(20) DEFAULT 'active',
    last_login_at       TIMESTAMPTZ,
    last_login_ip       INET,
    failed_login_count  INTEGER DEFAULT 0,
    locked_until        TIMESTAMPTZ,
    
    -- Timestamps
    created_at          TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    deleted_at          TIMESTAMPTZ,
    
    -- Constraints
    CONSTRAINT user_email_unique UNIQUE (email, organization_id),
    CONSTRAINT valid_role CHECK (role IN ('super_admin', 'org_admin', 'operator', 'developer', 'viewer')),
    CONSTRAINT valid_status CHECK (status IN ('active', 'inactive', 'suspended', 'pending'))
);

-- Indexes
CREATE INDEX idx_users_org ON users(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_email ON users(email) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_role ON users(organization_id, role) WHERE deleted_at IS NULL;
CREATE INDEX idx_users_status ON users(status) WHERE deleted_at IS NULL;
```

**Role Hierarchy:**

```
super_admin (All permissions)
    │
    ├── org_admin (Organization-level admin)
    │       │
    │       ├── operator (Device management, monitoring)
    │       │
    │       ├── developer (API access, testing)
    │       │
    │       └── viewer (Read-only access)
```

---

### 4.3 Table: devices

Lưu thông tin thiết bị IoT.

```sql
CREATE TABLE devices (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    
    -- Identity
    device_uid          VARCHAR(64) UNIQUE NOT NULL,
    name                VARCHAR(255) NOT NULL,
    description         TEXT,
    
    -- Cryptographic Identity
    public_key          BYTEA NOT NULL,
    public_key_algo     VARCHAR(20) DEFAULT 'ed25519',
    
    -- Blockchain Registration
    blockchain_tx_hash  VARCHAR(128),
    blockchain_status   VARCHAR(20) DEFAULT 'pending',
    registered_at       TIMESTAMPTZ,
    
    -- Device Info
    device_type         VARCHAR(50) NOT NULL,
    firmware_version    VARCHAR(50),
    hardware_version    VARCHAR(50),
    manufacturer        VARCHAR(100),
    model               VARCHAR(100),
    
    -- Network
    last_ip_address     INET,
    mac_address         MACADDR,
    
    -- Status
    status              VARCHAR(20) DEFAULT 'pending',
    last_seen_at        TIMESTAMPTZ,
    
    -- Metadata
    metadata            JSONB DEFAULT '{}',
    tags                TEXT[] DEFAULT '{}',
    location            JSONB,
    
    -- Timestamps
    created_at          TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    activated_at        TIMESTAMPTZ,
    deactivated_at      TIMESTAMPTZ,
    deleted_at          TIMESTAMPTZ,
    
    -- Constraints
    CONSTRAINT valid_device_type CHECK (device_type IN ('sensor', 'actuator', 'gateway', 'controller', 'camera', 'other')),
    CONSTRAINT valid_status CHECK (status IN ('pending', 'active', 'inactive', 'suspended', 'maintenance')),
    CONSTRAINT valid_blockchain_status CHECK (blockchain_status IN ('pending', 'submitted', 'confirmed', 'failed')),
    CONSTRAINT valid_public_key_length CHECK (octet_length(public_key) = 32)
);

-- Indexes
CREATE INDEX idx_devices_org ON devices(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_devices_uid ON devices(device_uid) WHERE deleted_at IS NULL;
CREATE INDEX idx_devices_status ON devices(organization_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_devices_type ON devices(organization_id, device_type) WHERE deleted_at IS NULL;
CREATE INDEX idx_devices_tags ON devices USING GIN(tags) WHERE deleted_at IS NULL;
CREATE INDEX idx_devices_last_seen ON devices(last_seen_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_devices_blockchain ON devices(blockchain_status) WHERE blockchain_status != 'confirmed';
```

**Metadata JSON Examples:**

```json
// Sensor
{
  "sensor_type": "temperature",
  "measurement_unit": "celsius",
  "min_value": -40,
  "max_value": 85,
  "precision": 0.1,
  "sampling_rate_ms": 1000
}

// Gateway
{
  "protocol_support": ["mqtt", "coap", "http"],
  "max_child_devices": 100,
  "child_devices": ["device-001", "device-002"]
}
```

**Location JSON Schema:**

```json
{
  "latitude": 10.8231,
  "longitude": 106.6297,
  "altitude": 10,
  "accuracy": 5,
  "building": "Factory A",
  "floor": 2,
  "zone": "Production Line 1"
}
```

---

### 4.4 Table: device_sessions

Lưu thông tin session của thiết bị.

```sql
CREATE TABLE device_sessions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id           UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    
    -- Session Info
    session_key_hash    BYTEA NOT NULL,
    nonce_counter       BIGINT DEFAULT 0,
    
    -- Connection Info
    edge_server_id      VARCHAR(100),
    ip_address          INET,
    protocol            VARCHAR(20),
    
    -- Timing
    connected_at        TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    last_activity_at    TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    expires_at          TIMESTAMPTZ NOT NULL,
    disconnected_at     TIMESTAMPTZ,
    
    -- Status
    status              VARCHAR(20) DEFAULT 'active',
    disconnect_reason   VARCHAR(100),
    
    -- Statistics
    messages_sent       BIGINT DEFAULT 0,
    messages_received   BIGINT DEFAULT 0,
    bytes_sent          BIGINT DEFAULT 0,
    bytes_received      BIGINT DEFAULT 0,
    
    -- Key Rotation
    rotation_count      INTEGER DEFAULT 0,
    previous_key_hash   BYTEA,
    previous_key_expires TIMESTAMPTZ,
    
    -- Constraints
    CONSTRAINT valid_session_status CHECK (status IN ('active', 'expired', 'revoked', 'disconnected')),
    CONSTRAINT valid_protocol CHECK (protocol IN ('tcp', 'websocket', 'coap', 'mqtt'))
);

-- Indexes
CREATE INDEX idx_device_sessions_device ON device_sessions(device_id);
CREATE INDEX idx_device_sessions_active ON device_sessions(device_id, status) WHERE status = 'active';
CREATE INDEX idx_device_sessions_edge ON device_sessions(edge_server_id) WHERE status = 'active';
CREATE INDEX idx_device_sessions_expires ON device_sessions(expires_at) WHERE status = 'active';

-- Partial index for cleanup
CREATE INDEX idx_device_sessions_old ON device_sessions(disconnected_at) 
    WHERE status != 'active' AND disconnected_at < NOW() - INTERVAL '7 days';
```

---

### 4.5 Table: policies

Lưu access control policies (HoBAC).

```sql
CREATE TABLE policies (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    
    -- Identity
    name                VARCHAR(255) NOT NULL,
    description         TEXT,
    
    -- Policy Type
    effect              VARCHAR(10) NOT NULL DEFAULT 'allow',
    priority            INTEGER DEFAULT 100,
    inheritable         BOOLEAN DEFAULT TRUE,
    
    -- Scope
    subjects            JSONB NOT NULL DEFAULT '[]',
    resources           JSONB NOT NULL DEFAULT '[]',
    actions             TEXT[] NOT NULL DEFAULT '{}',
    
    -- Conditions
    conditions          JSONB DEFAULT '[]',
    
    -- Status
    active              BOOLEAN DEFAULT TRUE,
    
    -- Audit
    created_by          UUID REFERENCES users(id),
    updated_by          UUID REFERENCES users(id),
    
    -- Timestamps
    created_at          TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    deleted_at          TIMESTAMPTZ,
    
    -- Constraints
    CONSTRAINT valid_effect CHECK (effect IN ('allow', 'deny')),
    CONSTRAINT valid_priority CHECK (priority BETWEEN 1 AND 1000),
    CONSTRAINT policy_name_org_unique UNIQUE (organization_id, name)
);

-- Indexes
CREATE INDEX idx_policies_org ON policies(organization_id) WHERE deleted_at IS NULL AND active = TRUE;
CREATE INDEX idx_policies_priority ON policies(organization_id, priority DESC) WHERE deleted_at IS NULL AND active = TRUE;
CREATE INDEX idx_policies_subjects ON policies USING GIN(subjects) WHERE deleted_at IS NULL AND active = TRUE;
CREATE INDEX idx_policies_resources ON policies USING GIN(resources) WHERE deleted_at IS NULL AND active = TRUE;
```

**Subjects JSON Schema:**

```json
[
  {
    "type": "role",
    "value": "operator"
  },
  {
    "type": "user",
    "value": "user-uuid-123"
  },
  {
    "type": "group",
    "value": "group-uuid-456"
  }
]
```

**Resources JSON Schema:**

```json
[
  {
    "type": "device",
    "value": "device-uuid-123"
  },
  {
    "type": "device_type",
    "value": "sensor"
  },
  {
    "type": "tag",
    "value": "floor:1"
  },
  {
    "type": "all",
    "value": "*"
  }
]
```

**Conditions JSON Schema:**

```json
[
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
    "value": ["192.168.1.0/24", "10.0.0.0/8"]
  },
  {
    "type": "mfa",
    "operator": "eq",
    "value": true
  }
]
```

---

### 4.6 Table: alerts

Lưu cảnh báo và events.

```sql
CREATE TABLE alerts (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    device_id           UUID REFERENCES devices(id) ON DELETE SET NULL,
    
    -- Alert Info
    type                VARCHAR(50) NOT NULL,
    severity            VARCHAR(20) NOT NULL,
    title               VARCHAR(255) NOT NULL,
    message             TEXT,
    
    -- Context
    context             JSONB DEFAULT '{}',
    source              VARCHAR(100),
    
    -- Status Workflow
    status              VARCHAR(20) DEFAULT 'open',
    acknowledged_at     TIMESTAMPTZ,
    acknowledged_by     UUID REFERENCES users(id),
    resolved_at         TIMESTAMPTZ,
    resolved_by         UUID REFERENCES users(id),
    resolution_note     TEXT,
    
    -- Notification Tracking
    notified_at         TIMESTAMPTZ,
    notification_channels TEXT[] DEFAULT '{}',
    
    -- Deduplication
    fingerprint         VARCHAR(64),
    occurrence_count    INTEGER DEFAULT 1,
    first_occurrence_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    last_occurrence_at  TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    -- Timestamps
    created_at          TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT valid_severity CHECK (severity IN ('critical', 'high', 'medium', 'low', 'info')),
    CONSTRAINT valid_alert_status CHECK (status IN ('open', 'acknowledged', 'resolved', 'suppressed'))
);

-- Indexes
CREATE INDEX idx_alerts_org ON alerts(organization_id);
CREATE INDEX idx_alerts_device ON alerts(device_id) WHERE device_id IS NOT NULL;
CREATE INDEX idx_alerts_status ON alerts(organization_id, status) WHERE status IN ('open', 'acknowledged');
CREATE INDEX idx_alerts_severity ON alerts(organization_id, severity) WHERE status = 'open';
CREATE INDEX idx_alerts_created ON alerts(created_at DESC);
CREATE INDEX idx_alerts_fingerprint ON alerts(fingerprint) WHERE status = 'open';

-- Partial index for recent alerts
CREATE INDEX idx_alerts_recent ON alerts(organization_id, created_at DESC) 
    WHERE created_at > NOW() - INTERVAL '7 days';
```

**Alert Types:**

| Type | Description |
|------|-------------|
| device_offline | Device went offline |
| auth_failure | Authentication failed |
| auth_suspicious | Suspicious authentication pattern |
| policy_violation | Access policy violated |
| key_rotation_failed | Session key rotation failed |
| threshold_exceeded | Metric threshold exceeded |
| certificate_expiring | Certificate expiring soon |
| system_error | Internal system error |

---

### 4.7 Table: audit_logs

Lưu audit trail cho compliance.

```sql
CREATE TABLE audit_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Entity being audited
    entity_type     VARCHAR(50) NOT NULL,
    entity_id       UUID NOT NULL,
    organization_id UUID,
    
    -- Action
    action          VARCHAR(50) NOT NULL,
    
    -- Actor
    actor_type      VARCHAR(20) NOT NULL,
    actor_id        UUID,
    actor_email     VARCHAR(255),
    
    -- Changes
    previous_value  JSONB,
    new_value       JSONB,
    changes         JSONB,
    
    -- Context
    ip_address      INET,
    user_agent      TEXT,
    request_id      VARCHAR(64),
    
    -- Metadata
    metadata        JSONB DEFAULT '{}',
    
    -- Timestamp (immutable)
    created_at      TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT valid_actor_type CHECK (actor_type IN ('user', 'device', 'system', 'api_key'))
) PARTITION BY RANGE (created_at);

-- Create monthly partitions
CREATE TABLE audit_logs_2024_01 PARTITION OF audit_logs
    FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
CREATE TABLE audit_logs_2024_02 PARTITION OF audit_logs
    FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');
-- Continue for future months...

-- Indexes (on each partition)
CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_org ON audit_logs(organization_id) WHERE organization_id IS NOT NULL;
CREATE INDEX idx_audit_actor ON audit_logs(actor_type, actor_id);
CREATE INDEX idx_audit_action ON audit_logs(action);
CREATE INDEX idx_audit_created ON audit_logs(created_at DESC);
```

**Audit Actions:**

| Entity Type | Actions |
|-------------|---------|
| device | create, update, delete, activate, deactivate, authenticate, rotate_key |
| user | create, update, delete, login, logout, password_change, mfa_enable |
| policy | create, update, delete, activate, deactivate, evaluate |
| organization | create, update, delete, settings_change |
| alert | create, acknowledge, resolve, suppress |

---

### 4.8 Table: telemetry_data (TimescaleDB Hypertable)

Lưu dữ liệu telemetry từ thiết bị.

```sql
-- Enable TimescaleDB extension
CREATE EXTENSION IF NOT EXISTS timescaledb;

CREATE TABLE telemetry_data (
    time            TIMESTAMPTZ NOT NULL,
    device_id       UUID NOT NULL,
    
    -- Metric identification
    metric_name     VARCHAR(100) NOT NULL,
    metric_type     VARCHAR(20) NOT NULL,
    
    -- Values (use appropriate column based on type)
    value_numeric   DOUBLE PRECISION,
    value_string    VARCHAR(255),
    value_boolean   BOOLEAN,
    value_json      JSONB,
    
    -- Quality
    quality         SMALLINT DEFAULT 192,  -- OPC UA quality code
    
    -- Source
    edge_server_id  VARCHAR(100),
    
    -- Tags for filtering
    tags            JSONB DEFAULT '{}',
    
    -- Constraints
    CONSTRAINT valid_metric_type CHECK (metric_type IN ('gauge', 'counter', 'histogram', 'string', 'boolean', 'json'))
);

-- Convert to hypertable
SELECT create_hypertable('telemetry_data', 'time', 
    chunk_time_interval => INTERVAL '1 day',
    if_not_exists => TRUE
);

-- Compression policy (compress chunks older than 7 days)
ALTER TABLE telemetry_data SET (
    timescaledb.compress,
    timescaledb.compress_segmentby = 'device_id, metric_name'
);

SELECT add_compression_policy('telemetry_data', INTERVAL '7 days');

-- Retention policy (drop chunks older than 90 days)
SELECT add_retention_policy('telemetry_data', INTERVAL '90 days');

-- Indexes
CREATE INDEX idx_telemetry_device_time ON telemetry_data(device_id, time DESC);
CREATE INDEX idx_telemetry_metric ON telemetry_data(device_id, metric_name, time DESC);
```

**Continuous Aggregates:**

```sql
-- Hourly aggregation
CREATE MATERIALIZED VIEW telemetry_hourly
WITH (timescaledb.continuous) AS
SELECT
    time_bucket('1 hour', time) AS bucket,
    device_id,
    metric_name,
    AVG(value_numeric) AS avg_value,
    MIN(value_numeric) AS min_value,
    MAX(value_numeric) AS max_value,
    COUNT(*) AS sample_count
FROM telemetry_data
WHERE metric_type = 'gauge'
GROUP BY bucket, device_id, metric_name
WITH NO DATA;

-- Refresh policy
SELECT add_continuous_aggregate_policy('telemetry_hourly',
    start_offset => INTERVAL '3 hours',
    end_offset => INTERVAL '1 hour',
    schedule_interval => INTERVAL '1 hour'
);

-- Daily aggregation
CREATE MATERIALIZED VIEW telemetry_daily
WITH (timescaledb.continuous) AS
SELECT
    time_bucket('1 day', time) AS bucket,
    device_id,
    metric_name,
    AVG(value_numeric) AS avg_value,
    MIN(value_numeric) AS min_value,
    MAX(value_numeric) AS max_value,
    COUNT(*) AS sample_count
FROM telemetry_data
WHERE metric_type = 'gauge'
GROUP BY bucket, device_id, metric_name
WITH NO DATA;

SELECT add_continuous_aggregate_policy('telemetry_daily',
    start_offset => INTERVAL '3 days',
    end_offset => INTERVAL '1 day',
    schedule_interval => INTERVAL '1 day'
);
```

---

## 5. Redis Cache Design

### 5.1 Key Naming Convention

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      REDIS KEY NAMING CONVENTION                         │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Format: {prefix}:{entity}:{id}:{sub-key}                               │
│                                                                          │
│  SESSIONS (db0):                                                         │
│  ├── session:user:{user_id}                  → User session data        │
│  ├── session:device:{device_id}              → Device session data      │
│  ├── session:api:{api_key_hash}              → API key session          │
│  ├── token:refresh:{token_hash}              → Refresh token mapping    │
│  └── token:blacklist:{token_hash}            → Blacklisted tokens       │
│                                                                          │
│  RATE LIMITING (db1):                                                    │
│  ├── rate:api:{ip}:{endpoint}                → API rate limit counter   │
│  ├── rate:auth:{device_id}                   → Auth attempt counter     │
│  ├── rate:login:{email}                      → Login attempt counter    │
│  └── rate:global:{endpoint}                  → Global endpoint limit    │
│                                                                          │
│  DEVICE STATUS (db2):                                                    │
│  ├── device:status:{device_id}               → Current device status    │
│  ├── device:session:{device_id}              → Active session info      │
│  ├── device:nonce:{device_id}                → Nonce counter            │
│  ├── edge:{edge_id}:devices                  → Set of connected devices │
│  └── org:{org_id}:online_count               → Online device count      │
│                                                                          │
│  CACHE (db0):                                                            │
│  ├── cache:device:{device_id}                → Device details cache     │
│  ├── cache:policy:{org_id}                   → Policy cache             │
│  ├── cache:org:{org_id}                      → Organization cache       │
│  └── cache:blockchain:{device_id}            → Blockchain data cache    │
│                                                                          │
│  PUB/SUB CHANNELS (db3):                                                 │
│  ├── channel:device:{device_id}              → Device events            │
│  ├── channel:org:{org_id}                    → Organization events      │
│  ├── channel:alerts                          → Alert notifications      │
│  └── channel:system                          → System events            │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### 5.2 Session Data Structure

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      SESSION DATA STRUCTURES                             │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  USER SESSION (Hash):                                                    │
│  Key: session:user:{user_id}                                            │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │ Field              │ Value                       │ Description      │ │
│  │ ───────────────────│─────────────────────────────│──────────────────│ │
│  │ id                 │ uuid                        │ Session ID       │ │
│  │ user_id            │ uuid                        │ User ID          │ │
│  │ org_id             │ uuid                        │ Organization     │ │
│  │ role               │ string                      │ User role        │ │
│  │ permissions        │ json                        │ Permission list  │ │
│  │ ip                 │ string                      │ IP address       │ │
│  │ user_agent         │ string                      │ Browser/client   │ │
│  │ created_at         │ timestamp                   │ Session start    │ │
│  │ last_activity      │ timestamp                   │ Last activity    │ │
│  │ expires_at         │ timestamp                   │ Expiration       │ │
│  │ mfa_verified       │ boolean                     │ MFA status       │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│  TTL: 3600 seconds (1 hour)                                             │
│                                                                          │
│  DEVICE SESSION (Hash):                                                  │
│  Key: session:device:{device_id}                                        │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │ Field              │ Value                       │ Description      │ │
│  │ ───────────────────│─────────────────────────────│──────────────────│ │
│  │ id                 │ uuid                        │ Session ID       │ │
│  │ device_id          │ uuid                        │ Device ID        │ │
│  │ org_id             │ uuid                        │ Organization     │ │
│  │ session_key        │ base64                      │ Encrypted key    │ │
│  │ key_version        │ integer                     │ Key rotation #   │ │
│  │ edge_server        │ string                      │ Connected edge   │ │
│  │ ip                 │ string                      │ IP address       │ │
│  │ protocol           │ string                      │ tcp/ws/coap      │ │
│  │ connected_at       │ timestamp                   │ Connection time  │ │
│  │ last_activity      │ timestamp                   │ Last message     │ │
│  │ expires_at         │ timestamp                   │ Key expiration   │ │
│  │ nonce_counter      │ integer                     │ Message counter  │ │
│  │ msg_sent           │ integer                     │ Messages sent    │ │
│  │ msg_recv           │ integer                     │ Messages received│ │
│  └────────────────────────────────────────────────────────────────────┘ │
│  TTL: 3660 seconds (1 hour + 1 minute buffer)                           │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### 5.3 Rate Limiting

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        RATE LIMITING STRATEGY                            │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ALGORITHM: Sliding Window Log                                          │
│                                                                          │
│  LIMITS:                                                                 │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │ Endpoint            │ Limit        │ Window    │ Key Pattern        │ │
│  │ ────────────────────│──────────────│───────────│────────────────────│ │
│  │ POST /auth/login    │ 5 requests   │ 1 minute  │ rate:login:{email} │ │
│  │ POST /auth/device   │ 10 requests  │ 1 minute  │ rate:auth:{device} │ │
│  │ GET /api/*          │ 100 requests │ 1 minute  │ rate:api:{ip}:*    │ │
│  │ POST /api/*         │ 50 requests  │ 1 minute  │ rate:api:{ip}:*    │ │
│  │ Global (all)        │ 10000 req    │ 1 minute  │ rate:global        │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│  IMPLEMENTATION:                                                         │
│  ```                                                                     │
│  -- Using Redis Sorted Set                                              │
│  ZADD rate:api:{ip}:{endpoint} {timestamp} {request_id}                 │
│  ZREMRANGEBYSCORE rate:api:{ip}:{endpoint} 0 {now - window}             │
│  ZCARD rate:api:{ip}:{endpoint}                                         │
│  EXPIRE rate:api:{ip}:{endpoint} {window}                               │
│  ```                                                                     │
│                                                                          │
│  RESPONSE HEADERS:                                                       │
│  • X-RateLimit-Limit: 100                                               │
│  • X-RateLimit-Remaining: 95                                            │
│  • X-RateLimit-Reset: 1705920000                                        │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 6. Indexes và Performance

### 6.1 Index Strategy

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         INDEX STRATEGY                                   │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  INDEX TYPES:                                                            │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │ Type               │ Use Case                    │ Example          │ │
│  │ ───────────────────│─────────────────────────────│──────────────────│ │
│  │ B-tree             │ Equality, range queries     │ id, created_at   │ │
│  │ Hash               │ Equality only               │ device_uid       │ │
│  │ GIN                │ JSONB, arrays               │ tags, metadata   │ │
│  │ BRIN               │ Large tables, sorted data   │ telemetry time   │ │
│  │ Partial            │ Frequently filtered subset  │ status='active'  │ │
│  │ Covering           │ Index-only scans            │ Include columns  │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│  HIGH-VALUE INDEXES:                                                     │
│                                                                          │
│  -- Devices: Most common queries                                        │
│  CREATE INDEX CONCURRENTLY idx_devices_org_status                       │
│      ON devices(organization_id, status)                                │
│      WHERE deleted_at IS NULL;                                          │
│                                                                          │
│  -- Sessions: Active session lookup                                      │
│  CREATE INDEX CONCURRENTLY idx_sessions_active                          │
│      ON device_sessions(device_id)                                      │
│      INCLUDE (session_key_hash, expires_at)                             │
│      WHERE status = 'active';                                           │
│                                                                          │
│  -- Policies: Fast policy evaluation                                    │
│  CREATE INDEX CONCURRENTLY idx_policies_evaluation                      │
│      ON policies(organization_id, priority DESC)                        │
│      INCLUDE (subjects, resources, actions, conditions, effect)         │
│      WHERE deleted_at IS NULL AND active = TRUE;                        │
│                                                                          │
│  -- Alerts: Dashboard query                                             │
│  CREATE INDEX CONCURRENTLY idx_alerts_dashboard                         │
│      ON alerts(organization_id, status, severity, created_at DESC)      │
│      WHERE status IN ('open', 'acknowledged');                          │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### 6.2 Query Optimization

```sql
-- EXPLAIN ANALYZE for common queries

-- Query 1: Get active devices for organization
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT id, device_uid, name, status, last_seen_at
FROM devices
WHERE organization_id = $1
  AND status = 'active'
  AND deleted_at IS NULL
ORDER BY last_seen_at DESC
LIMIT 100;

-- Expected: Index Scan using idx_devices_org_status
-- Target: < 5ms for 10,000 devices

-- Query 2: Policy evaluation
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT id, name, effect, priority, subjects, resources, actions, conditions
FROM policies
WHERE organization_id = $1
  AND active = TRUE
  AND deleted_at IS NULL
  AND (
    subjects @> '[{"type": "role", "value": "operator"}]'::jsonb
    OR subjects @> '[{"type": "user", "value": $2}]'::jsonb
  )
ORDER BY priority DESC;

-- Expected: Index Scan using idx_policies_evaluation + GIN filter
-- Target: < 10ms for 1,000 policies

-- Query 3: Recent telemetry
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT time, metric_name, value_numeric
FROM telemetry_data
WHERE device_id = $1
  AND metric_name = 'temperature'
  AND time > NOW() - INTERVAL '1 hour'
ORDER BY time DESC
LIMIT 100;

-- Expected: Index Scan (chunk exclusion by time)
-- Target: < 20ms for 1M records per device
```

### 6.3 Connection Pooling

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      CONNECTION POOLING                                  │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  PGBOUNCER CONFIGURATION:                                               │
│                                                                          │
│  [databases]                                                             │
│  iot_verify_main = host=pg-primary port=5432 dbname=iot_verify_main     │
│  iot_verify_readonly = host=pg-replica port=5432 dbname=iot_verify_main │
│                                                                          │
│  [pgbouncer]                                                             │
│  pool_mode = transaction                                                 │
│  max_client_conn = 1000                                                  │
│  default_pool_size = 25                                                  │
│  min_pool_size = 5                                                       │
│  reserve_pool_size = 5                                                   │
│  reserve_pool_timeout = 5                                                │
│  max_db_connections = 50                                                 │
│  max_user_connections = 50                                               │
│                                                                          │
│  CONNECTION DISTRIBUTION:                                                │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │ Service           │ Pool │ Primary │ Replica │ Notes               │ │
│  │ ──────────────────│──────│─────────│─────────│─────────────────────│ │
│  │ Backend API       │ 25   │    ✓    │    ✓    │ Read replica for GET│ │
│  │ Edge Server       │ 50   │    ✓    │    -    │ Session writes      │ │
│  │ Background Jobs   │ 10   │    ✓    │    -    │ Bulk operations     │ │
│  │ Analytics         │ 10   │    -    │    ✓    │ Read-only queries   │ │
│  │ Monitoring        │ 5    │    -    │    ✓    │ Health checks       │ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 7. Backup và Recovery

### 7.1 Backup Strategy

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         BACKUP STRATEGY                                  │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  BACKUP TYPES:                                                           │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │ Type          │ Frequency    │ Retention │ Storage        │ RTO    │ │
│  │ ──────────────│──────────────│───────────│────────────────│────────│ │
│  │ Full backup   │ Daily (2AM)  │ 30 days   │ S3 Glacier     │ 4 hours│ │
│  │ Incremental   │ Hourly       │ 7 days    │ S3 Standard    │ 1 hour │ │
│  │ WAL archiving │ Continuous   │ 7 days    │ S3 Standard    │ 5 min  │ │
│  │ Logical (dump)│ Weekly       │ 90 days   │ S3 Glacier     │ 8 hours│ │
│  └────────────────────────────────────────────────────────────────────┘ │
│                                                                          │
│  POSTGRESQL CONFIGURATION:                                               │
│                                                                          │
│  # postgresql.conf                                                       │
│  wal_level = replica                                                    │
│  archive_mode = on                                                      │
│  archive_command = 'pgbackrest --stanza=iot archive-push %p'           │
│  max_wal_senders = 5                                                    │
│  wal_keep_size = 1GB                                                    │
│                                                                          │
│  # pgbackrest.conf                                                       │
│  [global]                                                                │
│  repo1-type=s3                                                          │
│  repo1-s3-bucket=iot-verify-backup                                      │
│  repo1-s3-region=ap-southeast-1                                         │
│  repo1-retention-full=4                                                 │
│  repo1-retention-diff=7                                                 │
│  compress-type=lz4                                                      │
│  compress-level=6                                                       │
│                                                                          │
│  BACKUP SCHEDULE (CRON):                                                 │
│  # Full backup daily at 2 AM                                            │
│  0 2 * * * pgbackrest --stanza=iot --type=full backup                  │
│                                                                          │
│  # Differential backup every 6 hours                                    │
│  0 */6 * * * pgbackrest --stanza=iot --type=diff backup                │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### 7.2 Recovery Procedures

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      RECOVERY PROCEDURES                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  POINT-IN-TIME RECOVERY (PITR):                                         │
│                                                                          │
│  # Stop PostgreSQL                                                       │
│  sudo systemctl stop postgresql                                         │
│                                                                          │
│  # Restore to specific time                                             │
│  pgbackrest --stanza=iot --type=time \                                  │
│    --target="2024-01-22 14:30:00+07" restore                            │
│                                                                          │
│  # Start PostgreSQL                                                      │
│  sudo systemctl start postgresql                                        │
│                                                                          │
│  ─────────────────────────────────────────────────────────────────────  │
│                                                                          │
│  TABLE-LEVEL RECOVERY:                                                   │
│                                                                          │
│  # Restore specific table from backup                                   │
│  pg_restore -d iot_verify_main -t devices \                             │
│    -j 4 /backup/iot_verify_main.dump                                    │
│                                                                          │
│  ─────────────────────────────────────────────────────────────────────  │
│                                                                          │
│  REDIS RECOVERY:                                                         │
│                                                                          │
│  # Restore from RDB snapshot                                            │
│  redis-cli SHUTDOWN NOSAVE                                              │
│  cp /backup/dump.rdb /var/lib/redis/dump.rdb                            │
│  sudo systemctl start redis                                             │
│                                                                          │
│  # Or restore from AOF                                                   │
│  redis-cli BGREWRITEAOF                                                 │
│                                                                          │
│  ─────────────────────────────────────────────────────────────────────  │
│                                                                          │
│  DISASTER RECOVERY CHECKLIST:                                            │
│  □ Notify incident response team                                        │
│  □ Identify failure scope                                               │
│  □ Choose recovery point (latest vs specific time)                      │
│  □ Stop affected services                                               │
│  □ Restore database                                                     │
│  □ Verify data integrity                                                │
│  □ Restore Redis cache (or let it warm up)                             │
│  □ Restart services                                                     │
│  □ Verify functionality                                                 │
│  □ Post-incident review                                                 │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 8. Phụ lục

### 8.1 Database Migration Scripts

```sql
-- Migration: 001_initial_schema.sql
-- Description: Create initial database schema

BEGIN;

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create organizations table
CREATE TABLE organizations (...);

-- Create users table
CREATE TABLE users (...);

-- ... (all tables)

-- Insert initial data
INSERT INTO organizations (id, name, slug, plan) VALUES 
    ('00000000-0000-0000-0000-000000000001', 'System', 'system', 'enterprise');

COMMIT;
```

### 8.2 Monitoring Queries

```sql
-- Active connections per database
SELECT datname, count(*) 
FROM pg_stat_activity 
GROUP BY datname;

-- Slow queries (> 1 second)
SELECT pid, now() - pg_stat_activity.query_start AS duration, query
FROM pg_stat_activity
WHERE state = 'active' 
  AND now() - pg_stat_activity.query_start > interval '1 second';

-- Table sizes
SELECT 
    schemaname || '.' || tablename AS table,
    pg_size_pretty(pg_total_relation_size(schemaname || '.' || tablename)) AS total_size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname || '.' || tablename) DESC
LIMIT 20;

-- Index usage
SELECT 
    schemaname || '.' || relname AS table,
    indexrelname AS index,
    idx_scan AS scans,
    pg_size_pretty(pg_relation_size(indexrelid)) AS size
FROM pg_stat_user_indexes
ORDER BY idx_scan DESC
LIMIT 20;

-- Cache hit ratio (should be > 99%)
SELECT 
    sum(heap_blks_hit) / (sum(heap_blks_hit) + sum(heap_blks_read)) AS cache_hit_ratio
FROM pg_statio_user_tables;
```

### 8.3 Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 0.1 | 2024-01-18 | Database Team | Initial draft |
| 0.5 | 2024-01-20 | Dev Team | Added TimescaleDB |
| 1.0 | 2024-01-22 | All Teams | Final approval |

---

*Tài liệu này được kiểm soát phiên bản. Mọi thay đổi cần được review và approve.*
