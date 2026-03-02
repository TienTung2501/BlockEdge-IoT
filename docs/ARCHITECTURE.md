# IoT Verify Edge - Architecture Documentation

## System Overview

IoT Verify Edge là một hệ thống bảo mật toàn diện cho IoT, bao gồm các thành phần chính:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              BLOCKCHAIN LAYER                           │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                     Cardano Blockchain                           │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐   │   │
│  │  │  Identity    │  │ Session Key  │  │  HoBAC Controller    │   │   │
│  │  │  Registry    │  │  Registry    │  │  (Access Control)    │   │   │
│  │  └──────────────┘  └──────────────┘  └──────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ Blockfrost API
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                              APPLICATION LAYER                          │
│                                                                         │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                    Backend Server (Node.js/Express)              │   │
│  │  ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐    │   │
│  │  │    Auth    │ │   Device   │ │   Policy   │ │ Blockchain │    │   │
│  │  │  Service   │ │   Manager  │ │   Engine   │ │   Client   │    │   │
│  │  └────────────┘ └────────────┘ └────────────┘ └────────────┘    │   │
│  │  ┌────────────┐ ┌────────────┐ ┌────────────┐                   │   │
│  │  │  WebSocket │ │    REST    │ │   Metrics  │                   │   │
│  │  │   Server   │ │     API    │ │  Exporter  │                   │   │
│  │  └────────────┘ └────────────┘ └────────────┘                   │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                         │                   │                           │
│                 REST API│           Socket.io                           │
│                         ▼                   ▼                           │
│  ┌──────────────────────────────┐  ┌───────────────────────────────┐   │
│  │    Web Dashboard (React)     │  │    Mobile App (React Native)  │   │
│  │  ┌────────┐ ┌────────────┐   │  │  ┌────────┐ ┌────────────┐    │   │
│  │  │  Auth  │ │  Dashboard │   │  │  │  Auth  │ │  Dashboard │    │   │
│  │  │ Pages  │ │   Charts   │   │  │  │ Screens│ │   Views    │    │   │
│  │  └────────┘ └────────────┘   │  │  └────────┘ └────────────┘    │   │
│  │  ┌────────┐ ┌────────────┐   │  │  ┌────────┐ ┌────────────┐    │   │
│  │  │Devices │ │  Policies  │   │  │  │Devices │ │ QR Scanner │    │   │
│  │  │ Manage │ │   Editor   │   │  │  │  List  │ │  Pairing   │    │   │
│  │  └────────┘ └────────────┘   │  │  └────────┘ └────────────┘    │   │
│  └──────────────────────────────┘  └───────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                                EDGE LAYER                               │
│                                                                         │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                     Edge Server (Rust)                           │   │
│  │  ┌────────────────────────┐  ┌────────────────────────────┐     │   │
│  │  │   ChaCha20-Poly1305    │  │     Session Manager        │     │   │
│  │  │   Encryption Engine    │  │   (Key Rotation, Auth)     │     │   │
│  │  └────────────────────────┘  └────────────────────────────┘     │   │
│  │  ┌────────────────────────┐  ┌────────────────────────────┐     │   │
│  │  │   Protocol Gateway     │  │    Connection Pool         │     │   │
│  │  │   (MQTT, CoAP, HTTP)   │  │   (Max 1000 devices)       │     │   │
│  │  └────────────────────────┘  └────────────────────────────┘     │   │
│  └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                         Encrypted Channel (ChaCha20)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                               DEVICE LAYER                              │
│                                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌────────────┐  │
│  │    ESP32     │  │   ESP8266    │  │ Raspberry Pi │  │  Arduino   │  │
│  │  (520KB RAM) │  │  (80KB RAM)  │  │  (512MB RAM) │  │            │  │
│  │              │  │              │  │              │  │            │  │
│  │ ┌──────────┐ │  │ ┌──────────┐ │  │ ┌──────────┐ │  │ ┌────────┐ │  │
│  │ │ChaCha20  │ │  │ │ChaCha20  │ │  │ │ChaCha20  │ │  │ │ChaCha20│ │  │
│  │ │Client    │ │  │ │Client    │ │  │ │Client    │ │  │ │Client  │ │  │
│  │ └──────────┘ │  │ └──────────┘ │  │ └──────────┘ │  │ └────────┘ │  │
│  │ ┌──────────┐ │  │ ┌──────────┐ │  │ ┌──────────┐ │  │ ┌────────┐ │  │
│  │ │Ed25519   │ │  │ │Ed25519   │ │  │ │Ed25519   │ │  │ │Ed25519 │ │  │
│  │ │Keys      │ │  │ │Keys      │ │  │ │Keys      │ │  │ │Keys    │ │  │
│  │ └──────────┘ │  │ └──────────┘ │  │ └──────────┘ │  │ └────────┘ │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  └────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Authentication Flow

### Device Registration

```
Device                   Edge Server               Backend               Blockchain
   │                          │                       │                       │
   │  1. Generate Ed25519     │                       │                       │
   │     Key Pair             │                       │                       │
   │                          │                       │                       │
   │  2. Registration Request │                       │                       │
   │  (device_id, public_key) │                       │                       │
   │─────────────────────────>│                       │                       │
   │                          │  3. Forward Request   │                       │
   │                          │─────────────────────>│                       │
   │                          │                       │  4. Register Identity │
   │                          │                       │─────────────────────>│
   │                          │                       │                       │
   │                          │                       │  5. Identity UTXO     │
   │                          │                       │<─────────────────────│
   │                          │                       │                       │
   │                          │  6. Registration OK   │                       │
   │                          │<─────────────────────│                       │
   │  7. Success              │                       │                       │
   │<─────────────────────────│                       │                       │
```

### Session Authentication

```
Device                   Edge Server               Backend               Blockchain
   │                          │                       │                       │
   │  1. Auth Challenge       │                       │                       │
   │     Request              │                       │                       │
   │─────────────────────────>│                       │                       │
   │                          │  2. Get Device        │                       │
   │                          │     Identity          │                       │
   │                          │─────────────────────>│                       │
   │                          │                       │  3. Verify Identity   │
   │                          │                       │─────────────────────>│
   │                          │                       │                       │
   │                          │  4. Generate Nonce    │                       │
   │  5. Challenge            │<─────────────────────│                       │
   │     (nonce)              │                       │                       │
   │<─────────────────────────│                       │                       │
   │                          │                       │                       │
   │  6. Sign Nonce           │                       │                       │
   │     with Private Key     │                       │                       │
   │                          │                       │                       │
   │  7. Signed Response      │                       │                       │
   │─────────────────────────>│                       │                       │
   │                          │  8. Verify Signature  │                       │
   │                          │─────────────────────>│                       │
   │                          │                       │                       │
   │                          │  9. Generate          │                       │
   │                          │     Session Key       │                       │
   │                          │<─────────────────────│                       │
   │                          │                       │                       │
   │  10. Session Key         │                       │  11. Store Session    │
   │      (encrypted)         │                       │      Key on Chain     │
   │<─────────────────────────│                       │─────────────────────>│
   │                          │                       │                       │
   │  11. Encrypted           │                       │                       │
   │      Communication       │                       │                       │
   │<════════════════════════>│                       │                       │
```

---

## HoBAC Access Control

### Hierarchy Structure

```
                          ┌─────────────────┐
                          │  Organization   │
                          │    (Root)       │
                          └────────┬────────┘
                                   │
              ┌────────────────────┼────────────────────┐
              │                    │                    │
      ┌───────▼───────┐    ┌───────▼───────┐    ┌──────▼───────┐
      │  Department A  │    │ Department B  │    │ Department C │
      │   (Level 1)    │    │   (Level 1)   │    │   (Level 1)  │
      └───────┬────────┘    └───────┬───────┘    └──────────────┘
              │                     │
      ┌───────┼───────┐     ┌───────┼───────┐
      │       │       │     │       │       │
  ┌───▼──┐ ┌──▼───┐ ┌─▼──┐ ┌▼────┐ ┌▼────┐ ┌▼────┐
  │Team 1│ │Team 2│ │... │ │Team │ │Team │ │...  │
  │(L2)  │ │(L2)  │ │    │ │(L2) │ │(L2) │ │     │
  └──┬───┘ └──────┘ └────┘ └─────┘ └─────┘ └─────┘
     │
  ┌──▼────────────┐
  │ Device Group  │
  │   (Level 3)   │
  └───────────────┘
```

### Policy Evaluation

```
┌─────────────────────────────────────────────────────────────────┐
│                       Policy Evaluation                          │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  Input:                                                          │
│  - Subject (User/Device)                                         │
│  - Resource (Device/Endpoint)                                    │
│  - Action (read/write/execute)                                   │
│  - Context (time, location, etc.)                                │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  1. Find Applicable Policies                                     │
│     - Match subject roles                                        │
│     - Match resource patterns                                    │
│     - Filter by context conditions                               │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  2. Check Hierarchy Inheritance                                  │
│     - Parent policies                                            │
│     - Delegation chains                                          │
│     - Override rules                                             │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  3. Resolve Conflicts                                            │
│     - Deny overrides allow                                       │
│     - More specific wins                                         │
│     - Higher priority wins                                       │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  4. Return Decision                                              │
│     - ALLOW / DENY                                               │
│     - Audit log entry                                            │
└─────────────────────────────────────────────────────────────────┘
```

---

## ChaCha20-Poly1305 Encryption

### Message Format

```
┌──────────────────────────────────────────────────────────────────────┐
│                      Encrypted Message Format                        │
└──────────────────────────────────────────────────────────────────────┘

┌────────────┬─────────────────────────────────────────┬───────────────┐
│   Nonce    │              Ciphertext                 │     Tag       │
│  (12 bytes)│            (variable length)            │  (16 bytes)   │
└────────────┴─────────────────────────────────────────┴───────────────┘

Nonce: Random 96-bit value (unique per message)
Ciphertext: Encrypted payload
Tag: Poly1305 authentication tag
```

### Key Derivation

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Key Derivation                                │
└─────────────────────────────────────────────────────────────────────┘

  Master Key (256-bit)
        │
        ▼
  ┌───────────────┐
  │     HKDF      │ ◄── Salt + Context Info
  └───────────────┘
        │
        ├──────────────────┬─────────────────┐
        ▼                  ▼                 ▼
  ┌───────────┐     ┌───────────┐     ┌───────────┐
  │ Session   │     │  Device   │     │  Control  │
  │    Key    │     │    Key    │     │    Key    │
  └───────────┘     └───────────┘     └───────────┘
```

### Session Key Rotation

```
Time ─────────────────────────────────────────────────────────────────>

│◄─────── Session 1 ───────►│◄─────── Session 2 ───────►│◄── ... ──►│
│                           │                           │            │
│  Key: K1                  │  Key: K2                  │  Key: K3   │
│  Created: T0              │  Created: T0 + 1hr        │  Created:  │
│  Expires: T0 + 1hr        │  Expires: T0 + 2hr        │    ...     │
│                           │                           │            │

      ┌─────────────────────────────────────────────────────────────┐
      │  Key Rotation Process:                                       │
      │  1. Generate new key K(n+1)                                  │
      │  2. Encrypt K(n+1) with K(n)                                 │
      │  3. Send to device                                           │
      │  4. Grace period: both keys valid                            │
      │  5. Invalidate K(n)                                          │
      └─────────────────────────────────────────────────────────────┘
```

---

## Data Flow

### Sensor Data Upload

```
IoT Device              Edge Server                Backend                 Database
    │                        │                         │                       │
    │  1. Read Sensor        │                         │                       │
    │                        │                         │                       │
    │  2. Encrypt with       │                         │                       │
    │     Session Key        │                         │                       │
    │     (ChaCha20)         │                         │                       │
    │                        │                         │                       │
    │  3. Send Data ─────────>│                        │                       │
    │     (CoAP/MQTT)        │                         │                       │
    │                        │  4. Decrypt             │                       │
    │                        │                         │                       │
    │                        │  5. Validate            │                       │
    │                        │     Session             │                       │
    │                        │                         │                       │
    │                        │  6. Forward ───────────>│                       │
    │                        │     (HTTP/gRPC)         │                       │
    │                        │                         │  7. Process &         │
    │                        │                         │     Store             │
    │                        │                         │────────────────────>│
    │                        │                         │                       │
    │                        │                         │  8. Acknowledge       │
    │                        │  9. ACK <───────────────│                       │
    │  10. ACK <─────────────│                         │                       │
    │                        │                         │                       │
```

---

## Security Considerations

### Threat Model

| Threat | Mitigation |
|--------|------------|
| Man-in-the-Middle | End-to-end encryption (ChaCha20) |
| Replay Attack | Nonce uniqueness + timestamp |
| Identity Spoofing | Blockchain-based identity |
| Key Compromise | Session key rotation |
| Unauthorized Access | HoBAC policy enforcement |
| Data Tampering | Poly1305 authentication |

### Defense in Depth

```
┌─────────────────────────────────────────────────────────────────────┐
│ Layer 1: Network Security                                           │
│   - TLS 1.3 for transport                                           │
│   - Firewall rules                                                  │
│   - Rate limiting                                                   │
└─────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│ Layer 2: Protocol Security                                          │
│   - ChaCha20-Poly1305 encryption                                    │
│   - Session key rotation                                            │
│   - Nonce management                                                │
└─────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│ Layer 3: Identity Security                                          │
│   - Ed25519 signatures                                              │
│   - Blockchain-verified identity                                    │
│   - Certificate pinning                                             │
└─────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│ Layer 4: Access Control                                             │
│   - HoBAC policies                                                  │
│   - Least privilege                                                 │
│   - Audit logging                                                   │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Performance Metrics

### Target Performance

| Metric | Target | Actual |
|--------|--------|--------|
| Auth latency | < 100ms | ~50ms |
| Encryption throughput | > 10MB/s | ~15MB/s |
| Concurrent connections | 1000 | 1000 |
| Key rotation time | < 10s | ~5s |
| Blockchain confirmation | < 60s | ~45s |

### Resource Usage (ESP32)

| Component | RAM Usage | CPU Usage |
|-----------|-----------|-----------|
| ChaCha20 | ~2KB | 5% |
| Ed25519 | ~4KB | 10% |
| Network stack | ~10KB | 5% |
| Total | ~20KB | 20% |
