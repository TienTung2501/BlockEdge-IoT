# Blockchain Integration - UTXO Model và Smart Contracts Chi Tiết

## Mục Lục

1. [Tổng Quan Kiến Trúc Blockchain](#1-tổng-quan-kiến-trúc-blockchain)
2. [UTXO Model trên Cardano](#2-utxo-model-trên-cardano)
3. [Identity Registry Contract](#3-identity-registry-contract)
4. [Session Key Registry Contract](#4-session-key-registry-contract)
5. [HoBAC Controller Contract](#5-hobac-controller-contract)
6. [Transaction Flows và Spend Conditions](#6-transaction-flows-và-spend-conditions)
7. [Sequence Diagrams](#7-sequence-diagrams)
8. [Blockfrost API Integration](#8-blockfrost-api-integration)

---

## 1. Tổng Quan Kiến Trúc Blockchain

### 1.1 Stack Công Nghệ

```
┌─────────────────────────────────────────────────────────────┐
│                    APPLICATION LAYER                         │
│  ┌─────────────────┐  ┌─────────────────┐  ┌──────────────┐ │
│  │  Backend API    │  │  Edge Server    │  │  IoT Device  │ │
│  │  (Node.js)      │  │  (Rust)         │  │  (Firmware)  │ │
│  └────────┬────────┘  └────────┬────────┘  └──────┬───────┘ │
└───────────┼─────────────────────┼──────────────────┼─────────┘
            │                     │                  │
┌───────────┼─────────────────────┼──────────────────┼─────────┐
│           ▼                     ▼                  ▼         │
│  ┌────────────────────────────────────────────────────────┐  │
│  │              BLOCKCHAIN SERVICE LAYER                   │  │
│  │  ┌─────────────┐  ┌──────────────┐  ┌───────────────┐  │  │
│  │  │ Transaction │  │ UTXO Query   │  │ Datum Parser  │  │  │
│  │  │ Builder     │  │ Service      │  │ Service       │  │  │
│  │  └─────────────┘  └──────────────┘  └───────────────┘  │  │
│  └────────────────────────────────────────────────────────┘  │
│                              │                               │
│  ┌───────────────────────────▼────────────────────────────┐  │
│  │                  BLOCKFROST API                         │  │
│  │  • UTxOs Query    • Transaction Submit                  │  │
│  │  • Address Info   • Block Info                          │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
            │
┌───────────▼──────────────────────────────────────────────────┐
│                    CARDANO BLOCKCHAIN                         │
│  ┌──────────────────────────────────────────────────────┐    │
│  │              SMART CONTRACTS (AIKEN)                  │    │
│  │  ┌─────────────────┐  ┌─────────────────────────┐    │    │
│  │  │ identity_       │  │ session_key_            │    │    │
│  │  │ registry.ak     │  │ registry.ak             │    │    │
│  │  └─────────────────┘  └─────────────────────────┘    │    │
│  │  ┌─────────────────────────────────────────────┐     │    │
│  │  │         hobac_controller.ak                  │     │    │
│  │  └─────────────────────────────────────────────┘     │    │
│  └──────────────────────────────────────────────────────┘    │
│                                                              │
│  Network: Preprod (Testnet) / Mainnet                        │
└──────────────────────────────────────────────────────────────┘
```

### 1.2 Cardano Extended UTXO Model (EUTxO)

Cardano sử dụng mô hình Extended UTXO, khác biệt với Bitcoin UTXO:

| Đặc Điểm | Bitcoin UTXO | Cardano EUTxO |
|----------|--------------|---------------|
| Script | Chỉ locking script | Validator + Datum + Redeemer |
| Data | Không có | Có Datum (dữ liệu tùy ý) |
| Validation | Chỉ kiểm tra signature | Script logic phức tạp |
| Multi-asset | Không | Có (Native Tokens) |

#### EUTxO Components:

```
┌────────────────────────────────────────────────────────┐
│                    EUTxO Structure                      │
├────────────────────────────────────────────────────────┤
│  ┌──────────────────────────────────────────────────┐  │
│  │ Transaction Hash + Output Index = UTxO Reference  │  │
│  └──────────────────────────────────────────────────┘  │
│                                                        │
│  ┌──────────────────┐  ┌───────────────────────────┐  │
│  │ Address          │  │ Value (ADA + Tokens)      │  │
│  │ (Script Hash)    │  │ • Min ADA: ~2 ADA         │  │
│  └──────────────────┘  │ • Native Tokens (if any)  │  │
│                        └───────────────────────────┘  │
│  ┌──────────────────────────────────────────────────┐  │
│  │ DATUM (Inline or Hash)                            │  │
│  │ • Device Identity Data                            │  │
│  │ • Session Records                                 │  │
│  │ • HoBAC Policies                                  │  │
│  └──────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────┐
│                Transaction to Spend                     │
├────────────────────────────────────────────────────────┤
│  REDEEMER (Action)                                     │
│  • RegisterDevice { device, signature }                │
│  • InitiateSession { ... }                             │
│  • EvaluateAccess { request }                          │
└────────────────────────────────────────────────────────┘
```

---

## 2. UTXO Model trên Cardano

### 2.1 Cách Hoạt Động của UTXO trong Hệ Thống

```
Luồng Giao Dịch UTXO:

    ┌──────────────────────────────────────────────────────────────┐
    │                    INITIAL STATE                              │
    │  Contract Address: addr_test1...xyz                          │
    │  UTxO: TxHash#0                                              │
    │  Value: 5 ADA                                                │
    │  Datum: { devices: [], policies: [], nonce: 0 }             │
    └──────────────────────────────────────────────────────────────┘
                                    │
                                    │ RegisterDevice Transaction
                                    ▼
    ┌──────────────────────────────────────────────────────────────┐
    │                    TRANSACTION                                │
    │  ┌───────────────────────┐    ┌────────────────────────────┐ │
    │  │ INPUT                 │    │ OUTPUT                     │ │
    │  │ • UTxO: TxHash#0      │    │ • Address: Same contract   │ │
    │  │ • Redeemer:           │───▶│ • Value: 5 ADA             │ │
    │  │   RegisterDevice{...} │    │ • New Datum:               │ │
    │  │                       │    │   { devices: [device1],    │ │
    │  └───────────────────────┘    │     nonce: 1 }             │ │
    │                               └────────────────────────────┘ │
    │  + Collateral UTxO (để đảm bảo phí nếu script fail)         │
    │  + Fee: ~0.5 ADA                                             │
    └──────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
    ┌──────────────────────────────────────────────────────────────┐
    │                    NEW STATE                                  │
    │  UTxO: NewTxHash#0 (UTxO cũ đã được spent)                  │
    │  Value: 5 ADA                                                │
    │  Datum: { devices: [device1], policies: [], nonce: 1 }      │
    └──────────────────────────────────────────────────────────────┘
```

### 2.2 Spend Conditions (Điều Kiện Chi Tiêu)

Khi muốn "spend" một UTxO tại contract address, validator script phải trả về `True`. Các điều kiện được kiểm tra:

```aiken
// Pseudo-code mô tả logic validation

validator identity_registry {
  spend(datum, redeemer, tx) {
    when redeemer is {
      RegisterDevice { device, signature } -> {
        // CONDITION 1: Chữ ký hợp lệ
        signed_by(tx, datum.registry_owner) &&
        
        // CONDITION 2: Device chưa tồn tại
        !device_exists(datum.registered_devices, device.device_id) &&
        
        // CONDITION 3: Device phải active
        device.is_active &&
        
        // CONDITION 4: Public key hợp lệ
        bytearray.length(device.public_key) > 0
      }
      
      RevokeDevice { device_id } -> {
        // CONDITION 1: Chữ ký admin
        signed_by(tx, datum.registry_owner) &&
        
        // CONDITION 2: Device phải tồn tại
        device_exists(datum.registered_devices, device_id)
      }
    }
  }
}
```

---

## 3. Identity Registry Contract

### 3.1 Data Types

```aiken
/// Device types in the IoT network
pub type DeviceType {
  EdgeNode      // Edge computing node
  SensorNode    // IoT sensor
  Gateway       // IoT gateway
  EdgeServer    // Edge server
}

/// Device identity stored on-chain
pub type DeviceIdentity {
  device_id: ByteArray,                      // Unique device ID
  public_key: ByteArray,                     // Ed25519 public key
  device_type: DeviceType,                   // Device classification
  registration_timestamp: Int,               // POSIX timestamp
  is_active: Bool,                           // Active status
  metadata_hash: Hash<Blake2b_256, ByteArray> // Hash of metadata
}

/// Registry state (Datum)
pub type RegistryDatum {
  registry_owner: VerificationKeyHash,       // Admin public key hash
  registered_devices: List<DeviceIdentity>,  // All registered devices
  access_policies: List<HoBACPolicy>,        // Access control policies
  nonce: Int,                                // Replay protection
  version: Int                               // Contract version
}

/// Actions (Redeemer)
pub type RegistryAction {
  RegisterDevice { device: DeviceIdentity, signature: ByteArray }
  RevokeDevice { device_id: ByteArray }
  UpdateDevice { device_id: ByteArray, new_metadata_hash: Hash<...> }
  AddPolicy { policy: HoBACPolicy }
  RemovePolicy { policy_id: ByteArray }
  VerifyAuthentication { device_id, challenge_hash, response_signature }
}
```

### 3.2 Spend Conditions Chi Tiết

| Action | Điều Kiện | Mô Tả |
|--------|-----------|-------|
| RegisterDevice | `signed_by(tx, owner)` | Transaction phải có chữ ký của registry owner |
| | `!device_exists(device_id)` | Device ID chưa tồn tại trong registry |
| | `device.is_active == True` | Device phải được đánh dấu active |
| | `len(public_key) > 0` | Public key không được rỗng |
| RevokeDevice | `signed_by(tx, owner)` | Cần chữ ký admin |
| | `device_exists(device_id)` | Device phải tồn tại |
| UpdateDevice | `signed_by(tx, owner)` | Cần chữ ký admin |
| | `device_exists(device_id)` | Device phải tồn tại |
| AddPolicy | `signed_by(tx, owner)` | Cần chữ ký admin |
| | `!policy_exists(policy_id)` | Policy ID chưa tồn tại |
| | `valid_until > valid_from` | Time range hợp lệ |
| VerifyAuthentication | `device.is_active` | Device phải active |

### 3.3 UTXO Flow: Device Registration

```
                    DEVICE REGISTRATION FLOW
    
    ┌────────────────────────────────────────────────────────┐
    │ Step 1: Prepare Registration Data                       │
    │                                                         │
    │   Backend prepares DeviceIdentity:                      │
    │   {                                                     │
    │     device_id: "device_001",                           │
    │     public_key: <Ed25519 pubkey>,                      │
    │     device_type: SensorNode,                           │
    │     registration_timestamp: 1699920000,                │
    │     is_active: true,                                   │
    │     metadata_hash: blake2b_256(metadata)               │
    │   }                                                     │
    └────────────────────────────────────────────────────────┘
                              │
                              ▼
    ┌────────────────────────────────────────────────────────┐
    │ Step 2: Query Current Contract UTxO                     │
    │                                                         │
    │   GET /addresses/{contract_addr}/utxos                  │
    │   Response:                                             │
    │   {                                                     │
    │     tx_hash: "abc123...",                              │
    │     output_index: 0,                                   │
    │     amount: [{ unit: "lovelace", quantity: "5000000" }],│
    │     inline_datum: { registry_owner: "...",             │
    │                     registered_devices: [],            │
    │                     nonce: 5 }                         │
    │   }                                                     │
    └────────────────────────────────────────────────────────┘
                              │
                              ▼
    ┌────────────────────────────────────────────────────────┐
    │ Step 3: Build Transaction                               │
    │                                                         │
    │   Transaction {                                         │
    │     inputs: [                                          │
    │       { utxo: "abc123...#0",                           │
    │         redeemer: RegisterDevice { device, sig } }     │
    │     ],                                                 │
    │     outputs: [                                         │
    │       { address: contract_addr,                        │
    │         value: 5 ADA,                                  │
    │         datum: {                                       │
    │           registered_devices: [new_device],            │
    │           nonce: 6  // incremented                     │
    │         }                                              │
    │       }                                                │
    │     ],                                                 │
    │     collateral: [...],                                 │
    │     required_signers: [owner_vkh],                     │
    │     fee: 0.5 ADA                                       │
    │   }                                                     │
    └────────────────────────────────────────────────────────┘
                              │
                              ▼
    ┌────────────────────────────────────────────────────────┐
    │ Step 4: Sign & Submit                                   │
    │                                                         │
    │   1. Sign transaction with owner private key            │
    │   2. Submit via Blockfrost POST /tx/submit              │
    │   3. Wait for confirmation (1-2 blocks)                 │
    └────────────────────────────────────────────────────────┘
                              │
                              ▼
    ┌────────────────────────────────────────────────────────┐
    │ Step 5: Verification                                    │
    │                                                         │
    │   Query new UTxO to confirm device registered           │
    │   GET /addresses/{contract_addr}/utxos                  │
    │   Verify new_device in registered_devices list          │
    └────────────────────────────────────────────────────────┘
```

---

## 4. Session Key Registry Contract

### 4.1 Data Types

```aiken
/// Session key commitment
pub type KeyCommitment {
  commitment_hash: Hash<Blake2b_256, ByteArray>,  // H(session_key)
  node_id: ByteArray,                              // Node creating commitment
  timestamp: Int,                                  // Creation time
  expiry: Int                                      // Expiration time
}

/// Session states
pub type SessionState {
  Pending    // Waiting for acceptance
  Active     // Session established
  Expired    // Time expired
  Revoked    // Manually revoked
}

/// Session record on-chain
pub type SessionRecord {
  session_id: ByteArray,
  initiator_id: ByteArray,          // Device starting session
  responder_id: ByteArray,          // Edge server/device responding
  key_commitment: KeyCommitment,
  state: SessionState,
  created_at: Int,
  expires_at: Int,
  nonce: ByteArray                  // Replay protection
}

/// Registry datum
pub type SessionRegistryDatum {
  registry_owner: VerificationKeyHash,
  active_sessions: List<SessionRecord>,
  max_sessions: Int,                // Limit concurrent sessions
  session_timeout: Int,             // Default timeout
  nonce: Int
}

/// Session actions
pub type SessionAction {
  InitiateSession { initiator_id, responder_id, commitment, nonce }
  AcceptSession { session_id, responder_commitment }
  CompleteSession { session_id, final_commitment }
  RevokeSession { session_id, reason }
  CleanupExpired { current_time }
}
```

### 4.2 Three-Phase Session Establishment

```
    ┌─────────────────────────────────────────────────────────────────┐
    │              THREE-PHASE SESSION KEY ESTABLISHMENT               │
    └─────────────────────────────────────────────────────────────────┘

    Device                          Blockchain                    Edge Server
       │                               │                              │
       │  ══════════════ PHASE 1: INITIATION ══════════════           │
       │                               │                              │
       │  1. Generate key material:    │                              │
       │     k_device = random()       │                              │
       │     commitment = H(k_device)  │                              │
       │                               │                              │
       │  InitiateSession{             │                              │
       │    initiator: device_id,      │                              │
       │    responder: edge_id,        │                              │
       │    commitment: H(k_device),   │                              │
       │    nonce: nonce               │                              │
       │  }                            │                              │
       │─────────────────────────────▶ │                              │
       │                               │                              │
       │                    ┌──────────┴──────────┐                   │
       │                    │ Validator checks:   │                   │
       │                    │ • Under max_sessions│                   │
       │                    │ • Session not exists│                   │
       │                    │ • Valid commitment  │                   │
       │                    └──────────┬──────────┘                   │
       │                               │                              │
       │                    New UTxO with:                            │
       │                    SessionRecord{                            │
       │                      state: Pending,                         │
       │                      ...                                     │
       │                    }                                         │
       │                               │                              │
       │                               │ Event notification           │
       │                               │─────────────────────────────▶│
       │                               │                              │
       │  ══════════════ PHASE 2: ACCEPTANCE ══════════════           │
       │                               │                              │
       │                               │  2. Edge generates:          │
       │                               │     k_edge = random()        │
       │                               │     commitment = H(k_edge)   │
       │                               │                              │
       │                               │  AcceptSession{              │
       │                               │    session_id,               │
       │                               │    responder_commitment      │
       │                               │  }                           │
       │                               │◀─────────────────────────────│
       │                               │                              │
       │                    ┌──────────┴──────────┐                   │
       │                    │ Validator checks:   │                   │
       │                    │ • Session exists    │                   │
       │                    │ • State == Pending  │                   │
       │                    │ • Valid commitment  │                   │
       │                    └──────────┬──────────┘                   │
       │                               │                              │
       │  ══════════════ PHASE 3: COMPLETION ══════════════           │
       │                               │                              │
       │  3. Compute shared key:       │                              │
       │     session_key = KDF(k_device, k_edge, session_id)          │
       │     final_commitment = H(session_key)                        │
       │                               │                              │
       │  CompleteSession{             │                              │
       │    session_id,                │                              │
       │    final_commitment           │                              │
       │  }                            │                              │
       │─────────────────────────────▶ │                              │
       │                               │                              │
       │                    ┌──────────┴──────────┐                   │
       │                    │ Validator checks:   │                   │
       │                    │ • Session exists    │                   │
       │                    │ • Valid commitment  │                   │
       │                    └──────────┬──────────┘                   │
       │                               │                              │
       │                    UTxO updated:                             │
       │                    SessionRecord{                            │
       │                      state: Active,                          │
       │                      ...                                     │
       │                    }                                         │
       │                               │                              │
       │  ═══════════════ SESSION ACTIVE ═══════════════              │
       │                               │                              │
       │◀════════════ Encrypted communication ════════════▶          │
       │              using ChaCha20-Poly1305                         │
       │              with session_key                                │
       │                               │                              │
```

### 4.3 Spend Conditions

| Action | Điều Kiện | Khi Nào Spend |
|--------|-----------|---------------|
| InitiateSession | `sessions.length < max_sessions` | Tạo session mới |
| | `!session_exists(session_id)` | |
| | `len(commitment_hash) == 32` | |
| AcceptSession | `session.state == Pending` | Edge server chấp nhận |
| | `len(responder_commitment) == 32` | |
| CompleteSession | `session.state == Pending` | Hoàn tất handshake |
| | `len(final_commitment) == 32` | |
| RevokeSession | `signed_by(owner)` | Admin thu hồi session |
| | `session_exists(session_id)` | |
| CleanupExpired | `any(expired_sessions)` | Dọn dẹp sessions hết hạn |

---

## 5. HoBAC Controller Contract

### 5.1 HoBAC Model Overview

```
    ┌─────────────────────────────────────────────────────────────────┐
    │                    HoBAC ACCESS CONTROL MODEL                    │
    └─────────────────────────────────────────────────────────────────┘

    ┌───────────────────────────────────────────────────────────────┐
    │                         ENTITIES                               │
    │                                                                │
    │  ┌─────────────┐   ┌─────────────┐   ┌─────────────────────┐  │
    │  │  SUBJECT    │   │   OBJECT    │   │      CONTEXT        │  │
    │  │             │   │             │   │                     │  │
    │  │  • Device   │   │  • Resource │   │  • Time             │  │
    │  │  • User     │   │  • API      │   │  • Location         │  │
    │  │  • Service  │   │  • Data     │   │  • Network          │  │
    │  │             │   │             │   │  • Environment      │  │
    │  │ Attributes: │   │ Attributes: │   │                     │  │
    │  │ - role      │   │ - type      │   │ Attributes:         │  │
    │  │ - level     │   │ - owner     │   │ - time_of_day       │  │
    │  │ - department│   │ - sensitivity│  │ - ip_range          │  │
    │  └─────────────┘   └─────────────┘   └─────────────────────┘  │
    └───────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
    ┌───────────────────────────────────────────────────────────────┐
    │                         POLICIES                               │
    │                                                                │
    │  Policy = List<AccessRule>                                     │
    │                                                                │
    │  AccessRule {                                                  │
    │    subject_conditions: [                                       │
    │      { attr: "role", op: "eq", value: "sensor" }              │
    │    ],                                                          │
    │    object_conditions: [                                        │
    │      { attr: "type", op: "eq", value: "temperature_data" }    │
    │    ],                                                          │
    │    context_conditions: [                                       │
    │      { attr: "time", op: "gte", value: "08:00" },             │
    │      { attr: "time", op: "lte", value: "18:00" }              │
    │    ],                                                          │
    │    allowed_operations: [Read, Write],                          │
    │    effect: Permit,                                             │
    │    priority: 10                                                │
    │  }                                                             │
    └───────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
    ┌───────────────────────────────────────────────────────────────┐
    │                    POLICY EVALUATION                           │
    │                                                                │
    │  Combining Algorithms:                                         │
    │  • deny-overrides: Nếu có 1 Deny → Deny                       │
    │  • permit-overrides: Nếu có 1 Permit → Permit                 │
    │  • first-applicable: Rule đầu tiên match → quyết định         │
    │                                                                │
    │  Decision: Permit | Deny | NotApplicable | Indeterminate      │
    └───────────────────────────────────────────────────────────────┘
```

### 5.2 Data Types

```aiken
/// Entity types
pub type EntityType {
  Subject    // Entity requesting access (device, user)
  Object     // Resource being accessed (API, data)
  Context    // Environmental context (time, location)
}

/// Attribute definition
pub type Attribute {
  attr_id: ByteArray,
  attr_name: ByteArray,
  attr_value: ByteArray,
  attr_type: ByteArray,      // "string", "int", "bool"
  priority: Int
}

/// Entity in HoBAC
pub type Entity {
  entity_id: ByteArray,
  entity_type: EntityType,
  attributes: List<Attribute>,
  parent_entity: Option<ByteArray>,  // For hierarchy
  is_composite: Bool                  // Aggregated entity
}

/// Policy condition
pub type PolicyCondition {
  attribute_id: ByteArray,
  operator: ByteArray,        // "eq", "ne", "gt", "lt", "contains"
  expected_value: ByteArray
}

/// Access rule
pub type AccessRule {
  rule_id: ByteArray,
  subject_conditions: List<PolicyCondition>,
  object_conditions: List<PolicyCondition>,
  context_conditions: List<PolicyCondition>,
  allowed_operations: List<OperationType>,
  effect: Bool,               // True = Permit, False = Deny
  priority: Int
}

/// HoBAC Policy
pub type Policy {
  policy_id: ByteArray,
  policy_name: ByteArray,
  rules: List<AccessRule>,
  combining_algorithm: ByteArray,
  valid_from: Int,
  valid_until: Int,
  is_active: Bool
}

/// HoBAC Datum
pub type HoBACDatum {
  admin: VerificationKeyHash,
  entities: List<Entity>,
  policies: List<Policy>,
  access_log_hash: Hash<Blake2b_256, ByteArray>,
  nonce: Int
}
```

### 5.3 Policy Evaluation On-Chain

```
    ┌─────────────────────────────────────────────────────────────────┐
    │                    POLICY EVALUATION FLOW                        │
    └─────────────────────────────────────────────────────────────────┘

    Access Request:
    {
      subject_id: "device_001",
      object_id: "temperature_api",
      context_id: "daytime_context",
      operation: Read,
      timestamp: 1699920000
    }
                                    │
                                    ▼
    ┌───────────────────────────────────────────────────────────────┐
    │ Step 1: Entity Lookup                                          │
    │                                                                │
    │   subject = find_entity(entities, "device_001")               │
    │   object = find_entity(entities, "temperature_api")           │
    │   context = find_entity(entities, "daytime_context")          │
    │                                                                │
    │   Validate: subject.type == Subject ✓                         │
    │             object.type == Object ✓                           │
    │             context.type == Context ✓                         │
    └───────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
    ┌───────────────────────────────────────────────────────────────┐
    │ Step 2: Get Applicable Policies                                │
    │                                                                │
    │   active_policies = policies.filter(p =>                       │
    │     p.is_active &&                                             │
    │     p.valid_from <= now &&                                     │
    │     p.valid_until >= now                                       │
    │   )                                                            │
    └───────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
    ┌───────────────────────────────────────────────────────────────┐
    │ Step 3: Evaluate Each Rule                                     │
    │                                                                │
    │   For each policy:                                             │
    │     For each rule (sorted by priority):                        │
    │                                                                │
    │       subject_match = evaluate_conditions(                     │
    │         subject.attributes,                                    │
    │         rule.subject_conditions                                │
    │       )                                                        │
    │                                                                │
    │       object_match = evaluate_conditions(                      │
    │         object.attributes,                                     │
    │         rule.object_conditions                                 │
    │       )                                                        │
    │                                                                │
    │       context_match = evaluate_conditions(                     │
    │         context.attributes,                                    │
    │         rule.context_conditions                                │
    │       )                                                        │
    │                                                                │
    │       operation_match = rule.allowed_operations.contains(op)   │
    │                                                                │
    │       if (all matches):                                        │
    │         return rule.effect ? Permit : Deny                     │
    └───────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
    ┌───────────────────────────────────────────────────────────────┐
    │ Step 4: Combine Decisions                                      │
    │                                                                │
    │   if combining_algorithm == "deny-overrides":                  │
    │     if any(decisions == Deny): return Deny                     │
    │     if any(decisions == Permit): return Permit                 │
    │     return NotApplicable                                       │
    │                                                                │
    │   if combining_algorithm == "permit-overrides":                │
    │     if any(decisions == Permit): return Permit                 │
    │     if any(decisions == Deny): return Deny                     │
    │     return NotApplicable                                       │
    └───────────────────────────────────────────────────────────────┘
```

---

## 6. Transaction Flows và Spend Conditions

### 6.1 Tổng Hợp Spend Conditions

#### Identity Registry

```
┌────────────────────────────────────────────────────────────────────┐
│                    IDENTITY REGISTRY SPEND CONDITIONS              │
├─────────────────┬──────────────────────────────────────────────────┤
│ RegisterDevice  │ ✓ signed_by(owner)                               │
│                 │ ✓ !device_exists(device_id)                      │
│                 │ ✓ device.is_active == true                       │
│                 │ ✓ len(public_key) > 0                            │
├─────────────────┼──────────────────────────────────────────────────┤
│ RevokeDevice    │ ✓ signed_by(owner)                               │
│                 │ ✓ device_exists(device_id)                       │
├─────────────────┼──────────────────────────────────────────────────┤
│ UpdateDevice    │ ✓ signed_by(owner)                               │
│                 │ ✓ device_exists(device_id)                       │
├─────────────────┼──────────────────────────────────────────────────┤
│ AddPolicy       │ ✓ signed_by(owner)                               │
│                 │ ✓ !policy_exists(policy_id)                      │
│                 │ ✓ valid_until > valid_from                       │
├─────────────────┼──────────────────────────────────────────────────┤
│ RemovePolicy    │ ✓ signed_by(owner)                               │
│                 │ ✓ policy_exists(policy_id)                       │
├─────────────────┼──────────────────────────────────────────────────┤
│ VerifyAuth      │ ✓ device.is_active == true                       │
└─────────────────┴──────────────────────────────────────────────────┘
```

#### Session Key Registry

```
┌────────────────────────────────────────────────────────────────────┐
│                 SESSION KEY REGISTRY SPEND CONDITIONS              │
├─────────────────┬──────────────────────────────────────────────────┤
│ InitiateSession │ ✓ sessions.length < max_sessions                 │
│                 │ ✓ !session_exists(session_id)                    │
│                 │ ✓ len(commitment_hash) == 32                     │
│                 │ ✓ len(nonce) > 0                                 │
├─────────────────┼──────────────────────────────────────────────────┤
│ AcceptSession   │ ✓ session_exists(session_id)                     │
│                 │ ✓ session.state == Pending                       │
│                 │ ✓ len(responder_commitment) == 32                │
├─────────────────┼──────────────────────────────────────────────────┤
│ CompleteSession │ ✓ session_exists(session_id)                     │
│                 │ ✓ session.state == Pending                       │
│                 │ ✓ len(final_commitment) == 32                    │
├─────────────────┼──────────────────────────────────────────────────┤
│ RevokeSession   │ ✓ signed_by(owner)                               │
│                 │ ✓ session_exists(session_id)                     │
├─────────────────┼──────────────────────────────────────────────────┤
│ CleanupExpired  │ ✓ any(sessions.is_expired)                       │
└─────────────────┴──────────────────────────────────────────────────┘
```

#### HoBAC Controller

```
┌────────────────────────────────────────────────────────────────────┐
│                    HOBAC CONTROLLER SPEND CONDITIONS               │
├──────────────────────┬─────────────────────────────────────────────┤
│ RegisterEntity       │ ✓ signed_by(admin)                          │
│                      │ ✓ !entity_exists(entity_id)                 │
│                      │ ✓ len(entity_id) > 0                        │
├──────────────────────┼─────────────────────────────────────────────┤
│ UpdateEntityAttrs    │ ✓ signed_by(admin)                          │
│                      │ ✓ entity_exists(entity_id)                  │
│                      │ ✓ len(new_attributes) > 0                   │
├──────────────────────┼─────────────────────────────────────────────┤
│ RemoveEntity         │ ✓ signed_by(admin)                          │
│                      │ ✓ entity_exists(entity_id)                  │
├──────────────────────┼─────────────────────────────────────────────┤
│ CreateCompositeEntity│ ✓ signed_by(admin)                          │
│                      │ ✓ !entity_exists(new_entity_id)             │
│                      │ ✓ all(component_ids exist)                  │
│                      │ ✓ len(component_ids) >= 2                   │
├──────────────────────┼─────────────────────────────────────────────┤
│ AddPolicy            │ ✓ signed_by(admin)                          │
│                      │ ✓ !policy_exists(policy_id)                 │
│                      │ ✓ valid_until > valid_from                  │
│                      │ ✓ len(rules) > 0                            │
├──────────────────────┼─────────────────────────────────────────────┤
│ UpdatePolicy         │ ✓ signed_by(admin)                          │
│                      │ ✓ policy_exists(policy_id)                  │
│                      │ ✓ len(updated_rules) > 0                    │
├──────────────────────┼─────────────────────────────────────────────┤
│ RemovePolicy         │ ✓ signed_by(admin)                          │
│                      │ ✓ policy_exists(policy_id)                  │
├──────────────────────┼─────────────────────────────────────────────┤
│ EvaluateAccess       │ ✓ subject.type == Subject                   │
│                      │ ✓ object.type == Object                     │
│                      │ ✓ context.type == Context                   │
│                      │ ✓ all entities exist                        │
└──────────────────────┴─────────────────────────────────────────────┘
```

### 6.2 Khi Nào UTxO Được Spend?

```
    ┌─────────────────────────────────────────────────────────────────┐
    │                    UTXO LIFECYCLE                                │
    └─────────────────────────────────────────────────────────────────┘

    CREATE (Deployment):
    ┌─────────────────────────────────────────────────────────────────┐
    │ Transaction gửi ADA + Initial Datum đến Contract Address       │
    │                                                                  │
    │ Output:                                                          │
    │   Address: addr_test1wp...xyz (script address)                  │
    │   Value: 5 ADA                                                   │
    │   Datum: { devices: [], policies: [], nonce: 0 }                │
    │                                                                  │
    │ → UTxO được tạo tại contract address                            │
    └─────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
    SPEND (Update State):
    ┌─────────────────────────────────────────────────────────────────┐
    │ Transaction spend UTxO cũ và tạo UTxO mới                       │
    │                                                                  │
    │ Input:                                                           │
    │   UTxO: TxHash#0                                                │
    │   Redeemer: RegisterDevice { device: {...} }                    │
    │                                                                  │
    │ Validator Execution:                                             │
    │   1. Parse Datum từ UTxO                                        │
    │   2. Parse Redeemer từ Transaction                              │
    │   3. Kiểm tra Spend Conditions                                  │
    │   4. Return True/False                                          │
    │                                                                  │
    │ Output (nếu validator return True):                             │
    │   Address: Same contract address                                 │
    │   Value: 5 ADA                                                   │
    │   New Datum: { devices: [new_device], nonce: 1 }                │
    │                                                                  │
    │ → UTxO cũ consumed, UTxO mới created                            │
    └─────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
    QUERY (Read State):
    ┌─────────────────────────────────────────────────────────────────┐
    │ KHÔNG cần spend UTxO để đọc dữ liệu                             │
    │                                                                  │
    │ Query via Blockfrost:                                            │
    │   GET /addresses/{contract_addr}/utxos                          │
    │                                                                  │
    │ Response includes inline_datum:                                  │
    │   { devices: [...], policies: [...], nonce: N }                 │
    │                                                                  │
    │ → Off-chain verification, không tốn fee                         │
    └─────────────────────────────────────────────────────────────────┘
```

---

## 7. Sequence Diagrams

### 7.1 Complete Device Registration Flow

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                    DEVICE REGISTRATION SEQUENCE DIAGRAM                       │
└──────────────────────────────────────────────────────────────────────────────┘

    IoT Device         Backend API         Blockchain Service      Cardano
         │                   │                     │                  │
         │  Register         │                     │                  │
         │  Request          │                     │                  │
         │──────────────────▶│                     │                  │
         │  {                │                     │                  │
         │   deviceId,       │                     │                  │
         │   publicKey,      │                     │                  │
         │   deviceType      │                     │                  │
         │  }                │                     │                  │
         │                   │                     │                  │
         │                   │  Store in DB        │                  │
         │                   │  (PENDING status)   │                  │
         │                   │                     │                  │
         │                   │  registerOnChain()  │                  │
         │                   │────────────────────▶│                  │
         │                   │                     │                  │
         │                   │                     │  Query UTxOs     │
         │                   │                     │─────────────────▶│
         │                   │                     │                  │
         │                   │                     │  Current UTxO    │
         │                   │                     │◀─────────────────│
         │                   │                     │  (Datum, Value)  │
         │                   │                     │                  │
         │                   │                     │  Build Tx        │
         │                   │                     │  - Input: UTxO   │
         │                   │                     │  - Redeemer      │
         │                   │                     │  - Output: New   │
         │                   │                     │    Datum         │
         │                   │                     │                  │
         │                   │                     │  Sign with       │
         │                   │                     │  Admin Key       │
         │                   │                     │                  │
         │                   │                     │  Submit Tx       │
         │                   │                     │─────────────────▶│
         │                   │                     │                  │
         │                   │                     │                  │───┐
         │                   │                     │                  │   │ Validate
         │                   │                     │                  │   │ Script
         │                   │                     │                  │◀──┘
         │                   │                     │                  │
         │                   │                     │  Tx Hash         │
         │                   │                     │◀─────────────────│
         │                   │                     │                  │
         │                   │  txHash             │                  │
         │                   │◀────────────────────│                  │
         │                   │                     │                  │
         │                   │  Update DB          │                  │
         │                   │  (ACTIVE status,    │                  │
         │                   │   blockchainTxHash) │                  │
         │                   │                     │                  │
         │  Registration     │                     │                  │
         │  Confirmed        │                     │                  │
         │◀──────────────────│                     │                  │
         │  {                │                     │                  │
         │   deviceId,       │                     │                  │
         │   status: ACTIVE, │                     │                  │
         │   txHash          │                     │                  │
         │  }                │                     │                  │
         │                   │                     │                  │
```

### 7.2 Session Key Establishment Flow

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                  SESSION KEY ESTABLISHMENT SEQUENCE DIAGRAM                   │
└──────────────────────────────────────────────────────────────────────────────┘

    IoT Device      Backend API       Blockchain       Edge Server     Cardano
         │               │                │                 │             │
         │  Session      │                │                 │             │
         │  Request      │                │                 │             │
         │──────────────▶│                │                 │             │
         │               │                │                 │             │
         │               │  Generate k1   │                 │             │
         │               │  commitment1   │                 │             │
         │               │  = H(k1)       │                 │             │
         │               │                │                 │             │
         │               │  Initiate      │                 │             │
         │               │────────────────▶                 │             │
         │               │  Session       │                 │             │
         │               │                │                 │             │
         │               │                │  Submit         │             │
         │               │                │  InitiateSession│             │
         │               │                │────────────────────────────▶ │
         │               │                │                 │             │
         │               │                │                 │  Validator  │
         │               │                │                 │  checks     │
         │               │                │                 │◀───────────│
         │               │                │                 │             │
         │               │                │  txHash         │             │
         │               │                │◀────────────────────────────│
         │               │                │                 │             │
         │               │  Session       │                 │             │
         │               │  Pending       │                 │             │
         │◀──────────────│                │                 │             │
         │               │                │                 │             │
         │               │                │  Event:         │             │
         │               │                │  NewSession     │             │
         │               │                │────────────────▶│             │
         │               │                │                 │             │
         │               │                │                 │  Generate k2│
         │               │                │                 │  commitment2│
         │               │                │                 │  = H(k2)    │
         │               │                │                 │             │
         │               │                │  AcceptSession  │             │
         │               │                │◀────────────────│             │
         │               │                │                 │             │
         │               │                │  Submit         │             │
         │               │                │  AcceptSession  │             │
         │               │                │────────────────────────────▶│
         │               │                │                 │             │
         │               │                │  txHash         │             │
         │               │                │◀────────────────────────────│
         │               │                │                 │             │
         │               │  Edge Accepted │                 │             │
         │◀──────────────│                │                 │             │
         │               │                │                 │             │
         │  Compute:     │                │                 │             │
         │  session_key  │                │                 │             │
         │  = KDF(k1,k2) │                │                 │             │
         │               │                │                 │             │
         │  Complete     │                │                 │             │
         │  Session      │                │                 │             │
         │──────────────▶│                │                 │             │
         │               │                │                 │             │
         │               │  Submit        │                 │             │
         │               │  CompleteSession                 │             │
         │               │────────────────▶                 │             │
         │               │                │────────────────────────────▶│
         │               │                │                 │             │
         │               │                │  txHash         │             │
         │               │                │◀────────────────────────────│
         │               │                │                 │             │
         │  Session      │                │                 │             │
         │  Active       │                │                 │             │
         │◀──────────────│                │                 │             │
         │               │                │                 │             │
    ┌────┴────────────────────────────────────────────────────┴────┐
    │            ENCRYPTED COMMUNICATION WITH session_key          │
    │                     (ChaCha20-Poly1305)                      │
    └──────────────────────────────────────────────────────────────┘
         │                                                   │
         │  Encrypted     │                 │                │
         │  Data          │                 │                │
         │═══════════════════════════════════════════════════│
         │               │                 │                │
```

### 7.3 HoBAC Access Control Flow

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                      HOBAC ACCESS CONTROL SEQUENCE DIAGRAM                    │
└──────────────────────────────────────────────────────────────────────────────┘

    IoT Device       Edge Server       HoBAC Service      Cardano/Cache
         │                │                  │                  │
         │  Access        │                  │                  │
         │  Request       │                  │                  │
         │───────────────▶│                  │                  │
         │  {             │                  │                  │
         │   resource,    │                  │                  │
         │   action       │                  │                  │
         │  }             │                  │                  │
         │                │                  │                  │
         │                │  Build Access    │                  │
         │                │  Request         │                  │
         │                │  {               │                  │
         │                │   subject_id:    │                  │
         │                │     device_id    │                  │
         │                │   object_id:     │                  │
         │                │     resource     │                  │
         │                │   context_id:    │                  │
         │                │     current_ctx  │                  │
         │                │   operation:     │                  │
         │                │     action       │                  │
         │                │  }               │                  │
         │                │                  │                  │
         │                │  Evaluate        │                  │
         │                │─────────────────▶│                  │
         │                │                  │                  │
         │                │                  │  Check Local     │
         │                │                  │  Policy Cache    │
         │                │                  │                  │
         │                │                  │  (Cache Miss?)   │
         │                │                  │                  │
         │                │                  │  Query Policies  │
         │                │                  │─────────────────▶│
         │                │                  │                  │
         │                │                  │  Policies +      │
         │                │                  │  Entities        │
         │                │                  │◀─────────────────│
         │                │                  │                  │
         │                │                  │  ┌────────────┐  │
         │                │                  │  │ Evaluate   │  │
         │                │                  │  │ Policies   │  │
         │                │                  │  │            │  │
         │                │                  │  │ 1. Find    │  │
         │                │                  │  │    entities│  │
         │                │                  │  │            │  │
         │                │                  │  │ 2. Match   │  │
         │                │                  │  │    rules   │  │
         │                │                  │  │            │  │
         │                │                  │  │ 3. Combine │  │
         │                │                  │  │    results │  │
         │                │                  │  └────────────┘  │
         │                │                  │                  │
         │                │  Decision:       │                  │
         │                │  PERMIT/DENY     │                  │
         │                │◀─────────────────│                  │
         │                │  {               │                  │
         │                │   decision,      │                  │
         │                │   matched_policy,│                  │
         │                │   reason         │                  │
         │                │  }               │                  │
         │                │                  │                  │
         │                │                  │                  │
         │   ╔════════════╧══════════════════╧══════════════╗   │
         │   ║     IF decision == PERMIT                    ║   │
         │   ╚══════════════════════════════════════════════╝   │
         │                │                  │                  │
         │                │  Execute         │                  │
         │                │  Action          │                  │
         │                │                  │                  │
         │  Response      │                  │                  │
         │◀───────────────│                  │                  │
         │  (Data/ACK)    │                  │                  │
         │                │                  │                  │
         │   ╔════════════╧══════════════════╧══════════════╗   │
         │   ║     IF decision == DENY                      ║   │
         │   ╚══════════════════════════════════════════════╝   │
         │                │                  │                  │
         │  Error:        │                  │                  │
         │  Access Denied │                  │                  │
         │◀───────────────│                  │                  │
         │  {             │                  │                  │
         │   error: 403,  │                  │                  │
         │   reason       │                  │                  │
         │  }             │                  │                  │
         │                │                  │                  │
         │                │  Log Access      │                  │
         │                │  Attempt         │                  │
         │                │─────────────────▶│                  │
         │                │                  │  (Audit Log)     │
         │                │                  │                  │
```

### 7.4 Device Authentication Flow

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                    DEVICE AUTHENTICATION SEQUENCE DIAGRAM                     │
└──────────────────────────────────────────────────────────────────────────────┘

    IoT Device         Edge Server        Backend API         Cardano
         │                   │                  │                 │
         │  Connect          │                  │                 │
         │  (TLS Handshake)  │                  │                 │
         │◀═════════════════▶│                  │                 │
         │                   │                  │                 │
         │  Auth Request     │                  │                 │
         │  {device_id,      │                  │                 │
         │   public_key}     │                  │                 │
         │──────────────────▶│                  │                 │
         │                   │                  │                 │
         │                   │  Verify Device   │                 │
         │                   │  on Blockchain   │                 │
         │                   │─────────────────▶│                 │
         │                   │                  │                 │
         │                   │                  │  Query Identity │
         │                   │                  │  Registry       │
         │                   │                  │────────────────▶│
         │                   │                  │                 │
         │                   │                  │  Device Identity│
         │                   │                  │  (if exists)    │
         │                   │                  │◀────────────────│
         │                   │                  │                 │
         │                   │  Device Valid    │                 │
         │                   │◀─────────────────│                 │
         │                   │  {               │                 │
         │                   │   verified: true,│                 │
         │                   │   public_key_match│                │
         │                   │  }               │                 │
         │                   │                  │                 │
         │  Challenge        │                  │                 │
         │  {nonce}          │                  │                 │
         │◀──────────────────│                  │                 │
         │                   │                  │                 │
         │  Sign nonce       │                  │                 │
         │  with private key │                  │                 │
         │                   │                  │                 │
         │  Challenge        │                  │                 │
         │  Response         │                  │                 │
         │  {signature}      │                  │                 │
         │──────────────────▶│                  │                 │
         │                   │                  │                 │
         │                   │  ┌────────────┐  │                 │
         │                   │  │ Verify     │  │                 │
         │                   │  │ Signature  │  │                 │
         │                   │  │ with       │  │                 │
         │                   │  │ stored     │  │                 │
         │                   │  │ public_key │  │                 │
         │                   │  └────────────┘  │                 │
         │                   │                  │                 │
         │                   │  Signature       │                 │
         │                   │  Valid!          │                 │
         │                   │                  │                 │
         │                   │  Create Session  │                 │
         │                   │─────────────────▶│                 │
         │                   │                  │                 │
         │                   │                  │  Register       │
         │                   │                  │  Session Key    │
         │                   │                  │────────────────▶│
         │                   │                  │                 │
         │                   │  Session Key     │                 │
         │                   │◀─────────────────│                 │
         │                   │                  │                 │
         │  Auth Success     │                  │                 │
         │  {session_id,     │                  │                 │
         │   session_key,    │                  │                 │
         │   expires_at}     │                  │                 │
         │◀──────────────────│                  │                 │
         │                   │                  │                 │
    ┌────┴───────────────────┴──────────────────┴─────────────────┴────┐
    │                   AUTHENTICATED SESSION ESTABLISHED               │
    │                 All communication encrypted with session_key      │
    └──────────────────────────────────────────────────────────────────┘
         │                   │                  │                 │
```

### 7.5 Policy Anchoring Flow

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                      POLICY ANCHORING SEQUENCE DIAGRAM                        │
└──────────────────────────────────────────────────────────────────────────────┘

    Admin Dashboard      Backend API       Policy Service     Cardano
         │                   │                  │                 │
         │  Create Policy    │                  │                 │
         │  {name, rules,    │                  │                 │
         │   conditions}     │                  │                 │
         │──────────────────▶│                  │                 │
         │                   │                  │                 │
         │                   │  Validate &      │                 │
         │                   │  Store in DB     │                 │
         │                   │                  │                 │
         │  Policy Created   │                  │                 │
         │  (Draft)          │                  │                 │
         │◀──────────────────│                  │                 │
         │                   │                  │                 │
         │  Test Policy      │                  │                 │
         │  (Dry Run)        │                  │                 │
         │──────────────────▶│                  │                 │
         │                   │                  │                 │
         │                   │  testPolicy()    │                 │
         │                   │─────────────────▶│                 │
         │                   │                  │                 │
         │                   │  Test Results    │                 │
         │                   │◀─────────────────│                 │
         │                   │                  │                 │
         │  Dry Run Results  │                  │                 │
         │◀──────────────────│                  │                 │
         │                   │                  │                 │
         │  Anchor Policy    │                  │                 │
         │  on Blockchain    │                  │                 │
         │──────────────────▶│                  │                 │
         │                   │                  │                 │
         │                   │  computeHash()   │                 │
         │                   │─────────────────▶│                 │
         │                   │                  │                 │
         │                   │  policyHash =    │                 │
         │                   │  blake2b_256(    │                 │
         │                   │    policy)       │                 │
         │                   │◀─────────────────│                 │
         │                   │                  │                 │
         │                   │  Query Current   │                 │
         │                   │  HoBAC UTxO      │                 │
         │                   │─────────────────────────────────▶│
         │                   │                  │                 │
         │                   │  Current State   │                 │
         │                   │◀─────────────────────────────────│
         │                   │                  │                 │
         │                   │  Build Tx:       │                 │
         │                   │  AddPolicy {     │                 │
         │                   │    policy_id,    │                 │
         │                   │    policy_name,  │                 │
         │                   │    rules,        │                 │
         │                   │    valid_from,   │                 │
         │                   │    valid_until   │                 │
         │                   │  }               │                 │
         │                   │                  │                 │
         │                   │  Sign & Submit   │                 │
         │                   │─────────────────────────────────▶│
         │                   │                  │                 │
         │                   │                  │  ┌───────────┐ │
         │                   │                  │  │ Validator │ │
         │                   │                  │  │ Checks:   │ │
         │                   │                  │  │ - Admin   │ │
         │                   │                  │  │   signed  │ │
         │                   │                  │  │ - Policy  │ │
         │                   │                  │  │   new     │ │
         │                   │                  │  │ - Valid   │ │
         │                   │                  │  │   time    │ │
         │                   │                  │  └───────────┘ │
         │                   │                  │                 │
         │                   │  txHash          │                 │
         │                   │◀─────────────────────────────────│
         │                   │                  │                 │
         │                   │  Update DB:      │                 │
         │                   │  - blockchainHash│                 │
         │                   │  - txHash        │                 │
         │                   │  - anchoredAt    │                 │
         │                   │                  │                 │
         │  Policy Anchored  │                  │                 │
         │  {txHash,         │                  │                 │
         │   policyHash}     │                  │                 │
         │◀──────────────────│                  │                 │
         │                   │                  │                 │
    ┌────┴───────────────────┴──────────────────┴─────────────────┴────┐
    │                   POLICY NOW IMMUTABLE ON-CHAIN                   │
    │              Any modification requires new transaction            │
    └──────────────────────────────────────────────────────────────────┘
         │                   │                  │                 │
```

---

## 8. Blockfrost API Integration

### 8.1 API Endpoints Sử Dụng

| Operation | Endpoint | Method |
|-----------|----------|--------|
| Query UTxOs | `/addresses/{address}/utxos` | GET |
| Submit Transaction | `/tx/submit` | POST |
| Get Transaction | `/txs/{hash}` | GET |
| Get Block Info | `/blocks/latest` | GET |
| Evaluate Transaction | `/utils/txs/evaluate` | POST |

### 8.2 Backend Blockchain Service

```typescript
// services/blockchain.ts

export class BlockchainService {
  private blockfrost: BlockFrostAPI;
  
  constructor() {
    this.blockfrost = new BlockFrostAPI({
      projectId: process.env.BLOCKFROST_API_KEY,
      network: process.env.CARDANO_NETWORK || 'preprod'
    });
  }
  
  /**
   * Register device identity on blockchain
   */
  async registerDeviceIdentity(device: DeviceRegistration): Promise<string> {
    // 1. Query current contract UTxO
    const utxos = await this.blockfrost.addressesUtxos(
      process.env.IDENTITY_REGISTRY_ADDRESS
    );
    
    const currentUtxo = utxos[0]; // Contract has single UTxO
    const currentDatum = this.parseDatum(currentUtxo.inline_datum);
    
    // 2. Build new datum with device added
    const newDatum = {
      ...currentDatum,
      registered_devices: [...currentDatum.registered_devices, device],
      nonce: currentDatum.nonce + 1
    };
    
    // 3. Build redeemer
    const redeemer = {
      type: 'RegisterDevice',
      device: {
        device_id: device.deviceId,
        public_key: device.publicKey,
        device_type: device.deviceType,
        registration_timestamp: Date.now(),
        is_active: true,
        metadata_hash: this.hashMetadata(device.metadata)
      },
      signature: device.signature
    };
    
    // 4. Build transaction
    const tx = await this.buildTransaction({
      inputs: [{
        txHash: currentUtxo.tx_hash,
        outputIndex: currentUtxo.output_index,
        redeemer: this.serializeRedeemer(redeemer)
      }],
      outputs: [{
        address: process.env.IDENTITY_REGISTRY_ADDRESS,
        value: currentUtxo.amount,
        datum: this.serializeDatum(newDatum)
      }],
      collateral: await this.getCollateral(),
      requiredSigners: [process.env.ADMIN_PUBKEY_HASH]
    });
    
    // 5. Sign with admin key
    const signedTx = await this.signTransaction(tx, process.env.ADMIN_PRIVATE_KEY);
    
    // 6. Submit to network
    const txHash = await this.blockfrost.txSubmit(signedTx);
    
    return txHash;
  }
  
  /**
   * Verify device identity on blockchain
   */
  async verifyDeviceIdentity(
    deviceId: string,
    publicKey: string
  ): Promise<VerificationResult> {
    // Query contract UTxO
    const utxos = await this.blockfrost.addressesUtxos(
      process.env.IDENTITY_REGISTRY_ADDRESS
    );
    
    const datum = this.parseDatum(utxos[0].inline_datum);
    
    // Find device in registered devices
    const device = datum.registered_devices.find(
      (d: any) => d.device_id === deviceId
    );
    
    if (!device) {
      return {
        verified: false,
        onChain: false,
        reason: 'Device not found on blockchain'
      };
    }
    
    // Verify public key matches
    const publicKeyMatch = device.public_key === publicKey;
    
    return {
      verified: device.is_active && publicKeyMatch,
      onChain: true,
      publicKeyMatch,
      registeredAt: device.registration_timestamp,
      status: device.is_active ? 'ACTIVE' : 'REVOKED'
    };
  }
}
```

### 8.3 Error Handling

```typescript
// Common blockchain errors and handling

try {
  const txHash = await blockchainService.registerDevice(device);
} catch (error) {
  if (error.status_code === 400) {
    // Invalid transaction
    if (error.message.includes('ValueNotConservedUTxO')) {
      throw new BlockchainError('Insufficient ADA for transaction');
    }
    if (error.message.includes('ScriptFailure')) {
      throw new BlockchainError('Validator script failed - check spend conditions');
    }
  }
  
  if (error.status_code === 425) {
    // Transaction already in mempool
    throw new BlockchainError('Transaction pending, please wait');
  }
  
  if (error.status_code === 500) {
    // Blockfrost server error
    throw new BlockchainError('Blockchain service temporarily unavailable');
  }
  
  throw new BlockchainError(`Unknown error: ${error.message}`);
}
```

---

## Kết Luận

Tài liệu này cung cấp chi tiết về:

1. **UTXO Model**: Cách Cardano EUTxO hoạt động với Datum, Redeemer
2. **Spend Conditions**: Điều kiện chi tiết để spend UTxO cho mỗi action
3. **Smart Contracts**: Ba contracts chính và logic validation
4. **Transaction Flows**: Luồng giao dịch từ application đến blockchain
5. **Sequence Diagrams**: Tất cả flows quan trọng của hệ thống

### Key Points:
- **UTxO chỉ được spend khi validator return True**
- **Mỗi state change = 1 transaction mới**
- **Query data không cần spend (free)**
- **Admin signature required cho hầu hết operations**
- **Nonce tăng để prevent replay attacks**
