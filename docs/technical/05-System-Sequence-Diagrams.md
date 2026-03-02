# System Sequence Diagrams - Complete Feature Set

## Mục Lục

1. [System Overview](#1-system-overview)
2. [User Authentication Flows](#2-user-authentication-flows)
3. [Device Management Flows](#3-device-management-flows)
4. [Session Management Flows](#4-session-management-flows)
5. [Data Communication Flows](#5-data-communication-flows)
6. [Access Control Flows](#6-access-control-flows)
7. [Edge Server Flows](#7-edge-server-flows)
8. [Blockchain Integration Flows](#8-blockchain-integration-flows)
9. [Error Handling Flows](#9-error-handling-flows)
10. [System Monitoring Flows](#10-system-monitoring-flows)

---

## 1. System Overview

### 1.1 High-Level Architecture Diagram

```
┌──────────────────────────────────────────────────────────────────────────────────────┐
│                           IOT VERIFY EDGE - SYSTEM OVERVIEW                          │
└──────────────────────────────────────────────────────────────────────────────────────┘

                              ┌─────────────────┐
                              │   Admin/User    │
                              │   Dashboard     │
                              └────────┬────────┘
                                       │ HTTPS
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                              BACKEND LAYER                                           │
│  ┌───────────────────────────────────────────────────────────────────────────────┐  │
│  │                         Express.js API Server                                  │  │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌─────────────────┐   │  │
│  │  │  Auth Routes │  │Device Routes │  │Policy Routes │  │Blockchain Routes│   │  │
│  │  └──────────────┘  └──────────────┘  └──────────────┘  └─────────────────┘   │  │
│  │                                                                               │  │
│  │  ┌────────────────────────────────────────────────────────────────────────┐  │  │
│  │  │                          SERVICES LAYER                                 │  │  │
│  │  │  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌─────────────────┐   │  │  │
│  │  │  │   Crypto   │  │  Device    │  │   Policy   │  │   Blockchain    │   │  │  │
│  │  │  │  Service   │  │  Service   │  │   Service  │  │    Service      │   │  │  │
│  │  │  └────────────┘  └────────────┘  └────────────┘  └─────────────────┘   │  │  │
│  │  └────────────────────────────────────────────────────────────────────────┘  │  │
│  └───────────────────────────────────────────────────────────────────────────────┘  │
│                                        │                                            │
│  ┌─────────────────────┐    ┌──────────▼──────────┐    ┌──────────────────────────┐│
│  │     Socket.IO       │    │    PostgreSQL       │    │      Blockfrost API      ││
│  │  (Real-time Events) │    │    (Prisma ORM)     │    │    (Cardano Network)     ││
│  └─────────────────────┘    └─────────────────────┘    └──────────────────────────┘│
└──────────────────────────────────────────────────────────────────────────────────────┘
           │                                                          │
           │ WebSocket                                                │ HTTPS
           ▼                                                          ▼
┌───────────────────────────────────────────────────┐    ┌────────────────────────────┐
│                  EDGE LAYER                        │    │     CARDANO BLOCKCHAIN     │
│  ┌─────────────────────────────────────────────┐  │    │  ┌──────────────────────┐  │
│  │          Rust Edge Server                   │  │    │  │  Identity Registry   │  │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  │  │    │  │  (Smart Contract)    │  │
│  │  │  Crypto  │  │  HoBAC   │  │ Protocol │  │  │    │  └──────────────────────┘  │
│  │  │  Module  │  │  Engine  │  │  Handler │  │  │    │  ┌──────────────────────┐  │
│  │  └──────────┘  └──────────┘  └──────────┘  │  │    │  │ Session Key Registry │  │
│  └─────────────────────────────────────────────┘  │    │  │  (Smart Contract)    │  │
└───────────────────────────────────────────────────┘    │  └──────────────────────┘  │
           │                                              │  ┌──────────────────────┐  │
           │ TLS + ChaCha20                               │  │  HoBAC Controller    │  │
           ▼                                              │  │  (Smart Contract)    │  │
┌───────────────────────────────────────────────────┐    │  └──────────────────────┘  │
│                   IOT DEVICES                      │    └────────────────────────────┘
│  ┌───────────┐  ┌───────────┐  ┌───────────────┐  │
│  │  Sensor   │  │  Gateway  │  │  Edge Node    │  │
│  │   Node    │  │           │  │               │  │
│  └───────────┘  └───────────┘  └───────────────┘  │
└───────────────────────────────────────────────────┘
```

### 1.2 Component Communication Matrix

| Source | Target | Protocol | Authentication |
|--------|--------|----------|----------------|
| Dashboard → Backend | HTTPS | JWT Token |
| Backend → Database | TCP | Connection String |
| Backend → Blockfrost | HTTPS | API Key |
| Backend → Edge Server | WebSocket | Session Token |
| Edge Server → IoT Device | TLS | Challenge-Response + Session Key |
| IoT Device → Edge Server | ChaCha20-Poly1305 | Session Key |

---

## 2. User Authentication Flows

### 2.1 User Registration

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                           USER REGISTRATION FLOW                                    │
└────────────────────────────────────────────────────────────────────────────────────┘

    Web Client                    Backend API                    Database
         │                            │                             │
         │  POST /api/auth/register   │                             │
         │  {                         │                             │
         │    email: "user@example.com",                            │
         │    password: "secure123",  │                             │
         │    name: "John Doe"        │                             │
         │  }                         │                             │
         │───────────────────────────▶│                             │
         │                            │                             │
         │                            │  ┌─────────────────────┐    │
         │                            │  │ Validate Input:      │    │
         │                            │  │ • Email format       │    │
         │                            │  │ • Password length≥8  │    │
         │                            │  │ • Name not empty     │    │
         │                            │  └─────────────────────┘    │
         │                            │                             │
         │                            │  Check if email exists      │
         │                            │─────────────────────────────▶
         │                            │                             │
         │                            │  null (not found)           │
         │                            │◀─────────────────────────────
         │                            │                             │
         │                            │  ┌─────────────────────┐    │
         │                            │  │ Hash Password:       │    │
         │                            │  │ bcrypt(password, 12) │    │
         │                            │  └─────────────────────┘    │
         │                            │                             │
         │                            │  Create user record         │
         │                            │  {email, hash, name,        │
         │                            │   role: 'USER'}             │
         │                            │─────────────────────────────▶
         │                            │                             │
         │                            │  Created User               │
         │                            │◀─────────────────────────────
         │                            │                             │
         │                            │  ┌─────────────────────┐    │
         │                            │  │ Generate Tokens:     │    │
         │                            │  │ • accessToken (24h)  │    │
         │                            │  │ • refreshToken (7d)  │    │
         │                            │  └─────────────────────┘    │
         │                            │                             │
         │  201 Created               │                             │
         │  {                         │                             │
         │    user: {...},            │                             │
         │    accessToken,            │                             │
         │    refreshToken            │                             │
         │  }                         │                             │
         │◀───────────────────────────│                             │
         │                            │                             │
```

### 2.2 User Login

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                              USER LOGIN FLOW                                        │
└────────────────────────────────────────────────────────────────────────────────────┘

    Web Client                    Backend API                    Database
         │                            │                             │
         │  POST /api/auth/login      │                             │
         │  {                         │                             │
         │    email: "user@example.com",                            │
         │    password: "secure123"   │                             │
         │  }                         │                             │
         │───────────────────────────▶│                             │
         │                            │                             │
         │                            │  Find user by email         │
         │                            │─────────────────────────────▶
         │                            │                             │
         │                            │  User record                │
         │                            │  {id, email, hash,          │
         │                            │   role, isActive}           │
         │                            │◀─────────────────────────────
         │                            │                             │
         │                            │  ┌─────────────────────┐    │
         │                            │  │ Check:               │    │
         │                            │  │ • User exists?       │    │
         │                            │  │ • isActive == true?  │    │
         │                            │  └─────────────────────┘    │
         │                            │                             │
         │                            │  ┌─────────────────────┐    │
         │                            │  │ Verify Password:     │    │
         │                            │  │ bcrypt.compare(      │    │
         │                            │  │   password, hash)    │    │
         │                            │  └─────────────────────┘    │
         │                            │                             │
         │                            │  Update lastLoginAt        │
         │                            │─────────────────────────────▶
         │                            │                             │
         │                            │  ┌─────────────────────┐    │
         │                            │  │ Generate JWT:        │    │
         │                            │  │ {userId, email, role}│    │
         │                            │  │ exp: 24h             │    │
         │                            │  └─────────────────────┘    │
         │                            │                             │
         │  200 OK                    │                             │
         │  {                         │                             │
         │    user: {...},            │                             │
         │    accessToken,            │                             │
         │    refreshToken            │                             │
         │  }                         │                             │
         │◀───────────────────────────│                             │
         │                            │                             │
         │  ┌─────────────────────┐   │                             │
         │  │ Store tokens in     │   │                             │
         │  │ localStorage or     │   │                             │
         │  │ secure cookie       │   │                             │
         │  └─────────────────────┘   │                             │
         │                            │                             │
```

### 2.3 Token Refresh

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                             TOKEN REFRESH FLOW                                      │
└────────────────────────────────────────────────────────────────────────────────────┘

    Web Client                    Backend API                    Database
         │                            │                             │
         │  accessToken expired       │                             │
         │                            │                             │
         │  POST /api/auth/refresh    │                             │
         │  {refreshToken}            │                             │
         │───────────────────────────▶│                             │
         │                            │                             │
         │                            │  ┌─────────────────────┐    │
         │                            │  │ Verify refreshToken: │    │
         │                            │  │ • Valid signature?   │    │
         │                            │  │ • Not expired?       │    │
         │                            │  │ • Type == 'refresh'? │    │
         │                            │  └─────────────────────┘    │
         │                            │                             │
         │                            │  Find user by userId        │
         │                            │─────────────────────────────▶
         │                            │                             │
         │                            │  User (if active)           │
         │                            │◀─────────────────────────────
         │                            │                             │
         │                            │  ┌─────────────────────┐    │
         │                            │  │ Generate new tokens: │    │
         │                            │  │ • New accessToken    │    │
         │                            │  │ • New refreshToken   │    │
         │                            │  └─────────────────────┘    │
         │                            │                             │
         │  200 OK                    │                             │
         │  {accessToken, refreshToken}                             │
         │◀───────────────────────────│                             │
         │                            │                             │
```

---

## 3. Device Management Flows

### 3.1 Device Registration (Complete Flow)

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                        DEVICE REGISTRATION COMPLETE FLOW                            │
└────────────────────────────────────────────────────────────────────────────────────┘

    IoT Device        Backend API       Device Service      Blockchain        Database
         │                │                   │                  │                │
         │  Boot & Generate                   │                  │                │
         │  Key Pair (Ed25519)                │                  │                │
         │                │                   │                  │                │
         │  POST /api/devices/register        │                  │                │
         │  {                                 │                  │                │
         │    deviceId: "sensor_001",         │                  │                │
         │    publicKey: <base64>,            │                  │                │
         │    deviceType: "SensorNode",       │                  │                │
         │    metadata: {...}                 │                  │                │
         │  }                                 │                  │                │
         │───────────────▶│                   │                  │                │
         │                │                   │                  │                │
         │                │  register()       │                  │                │
         │                │──────────────────▶│                  │                │
         │                │                   │                  │                │
         │                │                   │  Validate device │                │
         │                │                   │  (format, type)  │                │
         │                │                   │                  │                │
         │                │                   │  Check duplicate │                │
         │                │                   │─────────────────────────────────▶│
         │                │                   │                  │                │
         │                │                   │  Not found       │                │
         │                │                   │◀─────────────────────────────────│
         │                │                   │                  │                │
         │                │                   │  Create device   │                │
         │                │                   │  (PENDING status)│                │
         │                │                   │─────────────────────────────────▶│
         │                │                   │                  │                │
         │                │                   │  Device created  │                │
         │                │                   │◀─────────────────────────────────│
         │                │                   │                  │                │
         │                │                   │  registerOnChain()               │
         │                │                   │─────────────────▶│                │
         │                │                   │                  │                │
         │                │                   │                  │  Submit Tx     │
         │                │                   │                  │  RegisterDevice│
         │                │                   │                  │───────▶        │
         │                │                   │                  │                │
         │                │                   │                  │  Tx confirmed  │
         │                │                   │                  │◀───────        │
         │                │                   │                  │                │
         │                │                   │  txHash          │                │
         │                │                   │◀─────────────────│                │
         │                │                   │                  │                │
         │                │                   │  Update status   │                │
         │                │                   │  → ACTIVE        │                │
         │                │                   │  + txHash        │                │
         │                │                   │─────────────────────────────────▶│
         │                │                   │                  │                │
         │                │  Device registered│                  │                │
         │                │◀──────────────────│                  │                │
         │                │                   │                  │                │
         │  201 Created   │                   │                  │                │
         │  {deviceId,    │                   │                  │                │
         │   status: ACTIVE,                  │                  │                │
         │   txHash}      │                   │                  │                │
         │◀───────────────│                   │                  │                │
         │                │                   │                  │                │
```

### 3.2 Device Activation (Challenge-Response)

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                      DEVICE ACTIVATION (CHALLENGE-RESPONSE)                         │
└────────────────────────────────────────────────────────────────────────────────────┘

    IoT Device            Edge Server           Backend API           Database
         │                     │                     │                    │
         │  Connect (TLS)      │                     │                    │
         │────────────────────▶│                     │                    │
         │                     │                     │                    │
         │  Activation Request │                     │                    │
         │  {deviceId}         │                     │                    │
         │────────────────────▶│                     │                    │
         │                     │                     │                    │
         │                     │  Verify device      │                    │
         │                     │  on blockchain      │                    │
         │                     │────────────────────▶│                    │
         │                     │                     │                    │
         │                     │                     │  Query Identity    │
         │                     │                     │  Registry          │
         │                     │                     │─────▶ Blockchain   │
         │                     │                     │                    │
         │                     │                     │  Device found      │
         │                     │                     │◀─────              │
         │                     │                     │                    │
         │                     │  Device verified    │                    │
         │                     │  {publicKey}        │                    │
         │                     │◀────────────────────│                    │
         │                     │                     │                    │
         │                     │  ┌───────────────┐  │                    │
         │                     │  │ Generate      │  │                    │
         │                     │  │ Challenge:    │  │                    │
         │                     │  │ nonce = random│  │                    │
         │                     │  │ (32 bytes)    │  │                    │
         │                     │  └───────────────┘  │                    │
         │                     │                     │                    │
         │  Challenge          │                     │                    │
         │  {nonce, timestamp} │                     │                    │
         │◀────────────────────│                     │                    │
         │                     │                     │                    │
         │  ┌───────────────┐  │                     │                    │
         │  │ Sign challenge│  │                     │                    │
         │  │ with private  │  │                     │                    │
         │  │ key (Ed25519) │  │                     │                    │
         │  └───────────────┘  │                     │                    │
         │                     │                     │                    │
         │  Challenge Response │                     │                    │
         │  {signature}        │                     │                    │
         │────────────────────▶│                     │                    │
         │                     │                     │                    │
         │                     │  ┌───────────────┐  │                    │
         │                     │  │ Verify sig    │  │                    │
         │                     │  │ using stored  │  │                    │
         │                     │  │ public key    │  │                    │
         │                     │  └───────────────┘  │                    │
         │                     │                     │                    │
         │                     │  Signature Valid!   │                    │
         │                     │                     │                    │
         │                     │  Create session     │                    │
         │                     │────────────────────▶│                    │
         │                     │                     │                    │
         │                     │                     │  Store session     │
         │                     │                     │───────────────────▶│
         │                     │                     │                    │
         │                     │  Session created    │                    │
         │                     │  {sessionId, key}   │                    │
         │                     │◀────────────────────│                    │
         │                     │                     │                    │
         │  Activation Success │                     │                    │
         │  {sessionId,        │                     │                    │
         │   sessionKey,       │                     │                    │
         │   expiresAt}        │                     │                    │
         │◀────────────────────│                     │                    │
         │                     │                     │                    │
    ┌────┴─────────────────────┴─────────────────────┴────────────────────┴────┐
    │                     DEVICE NOW AUTHENTICATED                              │
    │              All subsequent communication uses sessionKey                 │
    └──────────────────────────────────────────────────────────────────────────┘
```

### 3.3 Device Status Update

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                          DEVICE STATUS UPDATE FLOW                                  │
└────────────────────────────────────────────────────────────────────────────────────┘

    Admin Dashboard         Backend API          Device Service         Database
         │                       │                     │                    │
         │  PATCH /api/devices/:id/status              │                    │
         │  {status: "INACTIVE"}  │                    │                    │
         │  Authorization: Bearer <token>              │                    │
         │──────────────────────▶│                     │                    │
         │                       │                     │                    │
         │                       │  ┌──────────────┐   │                    │
         │                       │  │ Verify JWT   │   │                    │
         │                       │  │ Check role   │   │                    │
         │                       │  │ (OPERATOR+)  │   │                    │
         │                       │  └──────────────┘   │                    │
         │                       │                     │                    │
         │                       │  updateStatus()     │                    │
         │                       │────────────────────▶│                    │
         │                       │                     │                    │
         │                       │                     │  Find device       │
         │                       │                     │───────────────────▶│
         │                       │                     │                    │
         │                       │                     │  Device record     │
         │                       │                     │◀───────────────────│
         │                       │                     │                    │
         │                       │                     │  Terminate active  │
         │                       │                     │  sessions          │
         │                       │                     │───────────────────▶│
         │                       │                     │                    │
         │                       │                     │  Update status     │
         │                       │                     │───────────────────▶│
         │                       │                     │                    │
         │                       │                     │  Updated device    │
         │                       │                     │◀───────────────────│
         │                       │                     │                    │
         │                       │  Device updated     │                    │
         │                       │◀────────────────────│                    │
         │                       │                     │                    │
         │  200 OK               │                     │                    │
         │  {device: {...}}      │                     │                    │
         │◀──────────────────────│                     │                    │
         │                       │                     │                    │
         │                       │  WebSocket Event    │                    │
         │                       │  → All Clients      │                    │
         │                       │  "device:updated"   │                    │
         │                       │                     │                    │
```

---

## 4. Session Management Flows

### 4.1 Session Creation (Three-Phase Handshake)

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                    SESSION CREATION - THREE-PHASE HANDSHAKE                         │
└────────────────────────────────────────────────────────────────────────────────────┘

    IoT Device          Backend API         Edge Server          Blockchain
         │                   │                   │                    │
    ═════════════════════ PHASE 1: INITIATION ═════════════════════════
         │                   │                   │                    │
         │  Session Request  │                   │                    │
         │  {deviceId,       │                   │                    │
         │   edgeServerId}   │                   │                    │
         │──────────────────▶│                   │                    │
         │                   │                   │                    │
         │                   │  ┌─────────────┐  │                    │
         │                   │  │ Generate:   │  │                    │
         │                   │  │ k_device    │  │                    │
         │                   │  │ = random()  │  │                    │
         │                   │  │ commitment  │  │                    │
         │                   │  │ = H(k_device)│ │                    │
         │                   │  │ nonce       │  │                    │
         │                   │  └─────────────┘  │                    │
         │                   │                   │                    │
         │                   │  InitiateSession  │                    │
         │                   │─────────────────────────────────────▶ │
         │                   │  {initiator, responder,               │
         │                   │   commitment, nonce}                  │
         │                   │                   │                    │
         │                   │                   │   ┌─────────────┐ │
         │                   │                   │   │ Validator:  │ │
         │                   │                   │   │ • < max     │ │
         │                   │                   │   │ • unique ID │ │
         │                   │                   │   │ • valid hash│ │
         │                   │                   │   └─────────────┘ │
         │                   │                   │                    │
         │                   │  Session Pending  │  txHash           │
         │                   │◀─────────────────────────────────────│
         │                   │                   │                    │
         │  Session Initiated│                   │                    │
         │  {sessionId}      │                   │                    │
         │◀──────────────────│                   │                    │
         │                   │                   │                    │
         │                   │  Notify Edge      │                    │
         │                   │  (WebSocket)      │                    │
         │                   │──────────────────▶│                    │
         │                   │                   │                    │
    ═════════════════════ PHASE 2: ACCEPTANCE ═════════════════════════
         │                   │                   │                    │
         │                   │                   │  ┌─────────────┐   │
         │                   │                   │  │ Generate:   │   │
         │                   │                   │  │ k_edge      │   │
         │                   │                   │  │ = random()  │   │
         │                   │                   │  │ commitment  │   │
         │                   │                   │  │ = H(k_edge) │   │
         │                   │                   │  └─────────────┘   │
         │                   │                   │                    │
         │                   │  AcceptSession    │                    │
         │                   │◀──────────────────│                    │
         │                   │  {sessionId,      │                    │
         │                   │   responder_      │                    │
         │                   │   commitment}     │                    │
         │                   │                   │                    │
         │                   │  Submit to chain  │                    │
         │                   │─────────────────────────────────────▶ │
         │                   │                   │                    │
         │                   │  Session updated  │  txHash           │
         │                   │◀─────────────────────────────────────│
         │                   │                   │                    │
         │  Edge Accepted    │                   │                    │
         │  {k_edge_pub}     │                   │                    │
         │◀──────────────────│                   │                    │
         │                   │                   │                    │
    ═════════════════════ PHASE 3: COMPLETION ═════════════════════════
         │                   │                   │                    │
         │  ┌─────────────┐  │                   │                    │
         │  │ Compute:    │  │                   │                    │
         │  │ session_key │  │                   │                    │
         │  │ = KDF(      │  │                   │                    │
         │  │   k_device, │  │                   │                    │
         │  │   k_edge,   │  │                   │                    │
         │  │   sessionId)│  │                   │                    │
         │  └─────────────┘  │                   │                    │
         │                   │                   │                    │
         │  Complete Session │                   │                    │
         │  {sessionId,      │                   │                    │
         │   final_commit}   │                   │                    │
         │──────────────────▶│                   │                    │
         │                   │                   │                    │
         │                   │  CompleteSession  │                    │
         │                   │─────────────────────────────────────▶ │
         │                   │                   │                    │
         │                   │  Session Active   │  txHash           │
         │                   │◀─────────────────────────────────────│
         │                   │                   │                    │
         │  Session Active   │                   │                    │
         │  {sessionKey,     │                   │                    │
         │   expiresAt}      │                   │                    │
         │◀──────────────────│                   │                    │
         │                   │                   │                    │
    ┌────┴───────────────────┴───────────────────┴────────────────────┴────┐
    │                   SESSION ESTABLISHED - ACTIVE                        │
    │                Encrypted with ChaCha20-Poly1305                       │
    └──────────────────────────────────────────────────────────────────────┘
```

### 4.2 Session Revocation

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                           SESSION REVOCATION FLOW                                   │
└────────────────────────────────────────────────────────────────────────────────────┘

    Admin/System           Backend API         Edge Server          Blockchain
         │                     │                    │                    │
         │  POST /api/sessions/:id/revoke           │                    │
         │  {reason: "Security breach"}             │                    │
         │────────────────────▶│                    │                    │
         │                     │                    │                    │
         │                     │  Revoke locally    │                    │
         │                     │  (DB: REVOKED)     │                    │
         │                     │                    │                    │
         │                     │  Notify Edge       │                    │
         │                     │  (WebSocket)       │                    │
         │                     │───────────────────▶│                    │
         │                     │                    │                    │
         │                     │                    │  Drop session     │
         │                     │                    │  from memory      │
         │                     │                    │                    │
         │                     │                    │  Disconnect       │
         │                     │                    │  device           │
         │                     │                    │                    │
         │                     │  RevokeSession on  │                    │
         │                     │  blockchain        │                    │
         │                     │─────────────────────────────────────▶ │
         │                     │  {sessionId, reason}                  │
         │                     │                    │                    │
         │                     │                    │  ┌─────────────┐  │
         │                     │                    │  │ Validator:  │  │
         │                     │                    │  │ • signed_by │  │
         │                     │                    │  │   (owner)   │  │
         │                     │                    │  │ • exists    │  │
         │                     │                    │  └─────────────┘  │
         │                     │                    │                    │
         │                     │  txHash            │                    │
         │                     │◀─────────────────────────────────────│
         │                     │                    │                    │
         │  Session revoked    │                    │                    │
         │  {txHash}           │                    │                    │
         │◀────────────────────│                    │                    │
         │                     │                    │                    │
```

---

## 5. Data Communication Flows

### 5.1 Sensor Data Submission

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                         SENSOR DATA SUBMISSION FLOW                                 │
└────────────────────────────────────────────────────────────────────────────────────┘

    IoT Device          Edge Server           Backend API           Database
         │                   │                     │                    │
         │  ┌─────────────┐  │                     │                    │
         │  │ Collect     │  │                     │                    │
         │  │ sensor data │  │                     │                    │
         │  │ (temp, etc.)│  │                     │                    │
         │  └─────────────┘  │                     │                    │
         │                   │                     │                    │
         │  ┌─────────────┐  │                     │                    │
         │  │ Encrypt:    │  │                     │                    │
         │  │ ChaCha20-   │  │                     │                    │
         │  │ Poly1305    │  │                     │                    │
         │  │ (sessionKey)│  │                     │                    │
         │  └─────────────┘  │                     │                    │
         │                   │                     │                    │
         │  Encrypted Data   │                     │                    │
         │  {ciphertext,     │                     │                    │
         │   nonce, tag}     │                     │                    │
         │──────────────────▶│                     │                    │
         │                   │                     │                    │
         │                   │  ┌─────────────┐    │                    │
         │                   │  │ Decrypt &   │    │                    │
         │                   │  │ Verify AEAD │    │                    │
         │                   │  │ tag         │    │                    │
         │                   │  └─────────────┘    │                    │
         │                   │                     │                    │
         │                   │  ┌─────────────┐    │                    │
         │                   │  │ Local       │    │                    │
         │                   │  │ Processing: │    │                    │
         │                   │  │ • Filtering │    │                    │
         │                   │  │ • Aggregation│   │                    │
         │                   │  │ • Caching   │    │                    │
         │                   │  └─────────────┘    │                    │
         │                   │                     │                    │
         │                   │  POST /api/data     │                    │
         │                   │  {sensorType,       │                    │
         │                   │   value, unit,      │                    │
         │                   │   timestamp}        │                    │
         │                   │────────────────────▶│                    │
         │                   │                     │                    │
         │                   │                     │  Insert data       │
         │                   │                     │───────────────────▶│
         │                   │                     │                    │
         │                   │                     │  Data stored       │
         │                   │                     │◀───────────────────│
         │                   │                     │                    │
         │                   │  201 Created        │                    │
         │                   │◀────────────────────│                    │
         │                   │                     │                    │
         │  ACK              │                     │                    │
         │  (encrypted)      │                     │                    │
         │◀──────────────────│                     │                    │
         │                   │                     │                    │
         │                   │  WebSocket Event    │                    │
         │                   │  "data:new"         │                    │
         │                   │  → Dashboard        │                    │
         │                   │                     │                    │
```

### 5.2 Batch Data Submission

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                         BATCH DATA SUBMISSION FLOW                                  │
└────────────────────────────────────────────────────────────────────────────────────┘

    IoT Device          Edge Server           Backend API           Database
         │                   │                     │                    │
         │  ┌─────────────┐  │                     │                    │
         │  │ Buffer data │  │                     │                    │
         │  │ locally     │  │                     │                    │
         │  │ (N readings)│  │                     │                    │
         │  └─────────────┘  │                     │                    │
         │                   │                     │                    │
         │  Batch Request    │                     │                    │
         │  {readings: [     │                     │                    │
         │    {type, value,  │                     │                    │
         │     timestamp},   │                     │                    │
         │    ...            │                     │                    │
         │  ]}               │                     │                    │
         │  (encrypted)      │                     │                    │
         │──────────────────▶│                     │                    │
         │                   │                     │                    │
         │                   │  Decrypt & Validate │                    │
         │                   │                     │                    │
         │                   │  POST /api/data/batch                    │
         │                   │  {readings: [...]}  │                    │
         │                   │────────────────────▶│                    │
         │                   │                     │                    │
         │                   │                     │  ┌──────────────┐  │
         │                   │                     │  │ Bulk Insert  │  │
         │                   │                     │  │ createMany() │  │
         │                   │                     │  └──────────────┘  │
         │                   │                     │                    │
         │                   │                     │  Insert all       │
         │                   │                     │───────────────────▶│
         │                   │                     │                    │
         │                   │                     │  {count: N}        │
         │                   │                     │◀───────────────────│
         │                   │                     │                    │
         │                   │  201 Created        │                    │
         │                   │  {created: N}       │                    │
         │                   │◀────────────────────│                    │
         │                   │                     │                    │
         │  Batch ACK        │                     │                    │
         │  {received: N}    │                     │                    │
         │◀──────────────────│                     │                    │
         │                   │                     │                    │
```

### 5.3 Command Dispatch to Device

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                         COMMAND DISPATCH TO DEVICE                                  │
└────────────────────────────────────────────────────────────────────────────────────┘

    Dashboard            Backend API          Edge Server          IoT Device
         │                    │                    │                    │
         │  POST /api/devices/:id/command          │                    │
         │  {command: "reboot",                    │                    │
         │   params: {...}}   │                    │                    │
         │───────────────────▶│                    │                    │
         │                    │                    │                    │
         │                    │  ┌──────────────┐  │                    │
         │                    │  │ Validate:    │  │                    │
         │                    │  │ • Auth       │  │                    │
         │                    │  │ • Device     │  │                    │
         │                    │  │   exists     │  │                    │
         │                    │  │ • User has   │  │                    │
         │                    │  │   permission │  │                    │
         │                    │  └──────────────┘  │                    │
         │                    │                    │                    │
         │                    │  Store command     │                    │
         │                    │  (PENDING)         │                    │
         │                    │                    │                    │
         │                    │  WebSocket:        │                    │
         │                    │  "command:dispatch"│                    │
         │                    │───────────────────▶│                    │
         │                    │                    │                    │
         │                    │                    │  ┌──────────────┐  │
         │                    │                    │  │ Check device │  │
         │                    │                    │  │ is connected │  │
         │                    │                    │  │ & authorized │  │
         │                    │                    │  └──────────────┘  │
         │                    │                    │                    │
         │                    │                    │  Encrypt command   │
         │                    │                    │  (ChaCha20)        │
         │                    │                    │                    │
         │                    │                    │  Command           │
         │                    │                    │  (encrypted)       │
         │                    │                    │───────────────────▶│
         │                    │                    │                    │
         │                    │                    │                    │
         │                    │                    │                    │  Execute
         │                    │                    │                    │  command
         │                    │                    │                    │
         │                    │                    │  ACK               │
         │                    │                    │  (encrypted)       │
         │                    │                    │◀───────────────────│
         │                    │                    │                    │
         │                    │  Command executed  │                    │
         │                    │◀───────────────────│                    │
         │                    │                    │                    │
         │                    │  Update command    │                    │
         │                    │  status → EXECUTED │                    │
         │                    │                    │                    │
         │  Command result    │                    │                    │
         │  {status: SUCCESS} │                    │                    │
         │◀───────────────────│                    │                    │
         │                    │                    │                    │
```

---

## 6. Access Control Flows

### 6.1 HoBAC Policy Evaluation (Complete)

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                       HOBAC POLICY EVALUATION FLOW                                  │
└────────────────────────────────────────────────────────────────────────────────────┘

    IoT Device          Edge Server         Policy Service         Blockchain
         │                   │                    │                     │
         │  Access Request   │                    │                     │
         │  {resource:       │                    │                     │
         │   "temp_sensor",  │                    │                     │
         │   action: "read"} │                    │                     │
         │──────────────────▶│                    │                     │
         │                   │                    │                     │
         │                   │  Build Context:    │                     │
         │                   │  {                 │                     │
         │                   │   subject: device, │                     │
         │                   │   object: resource,│                     │
         │                   │   context: {       │                     │
         │                   │     time, location,│                     │
         │                   │     network}       │                     │
         │                   │  }                 │                     │
         │                   │                    │                     │
         │                   │  evaluateAccess()  │                     │
         │                   │───────────────────▶│                     │
         │                   │                    │                     │
         │                   │                    │  Check cache        │
         │                   │                    │  (TTL: 5min)        │
         │                   │                    │                     │
         │                   │                    │  Cache Miss →       │
         │                   │                    │  Query Blockchain   │
         │                   │                    │                     │
         │                   │                    │  GET policies       │
         │                   │                    │────────────────────▶│
         │                   │                    │                     │
         │                   │                    │  HoBACDatum         │
         │                   │                    │  {entities,         │
         │                   │                    │   policies}         │
         │                   │                    │◀────────────────────│
         │                   │                    │                     │
         │                   │                    │  ┌────────────────┐ │
         │                   │                    │  │ EVALUATION:    │ │
         │                   │                    │  │                │ │
         │                   │                    │  │ 1. Find active │ │
         │                   │                    │  │    policies    │ │
         │                   │                    │  │                │ │
         │                   │                    │  │ 2. For each    │ │
         │                   │                    │  │    policy:     │ │
         │                   │                    │  │    - Match     │ │
         │                   │                    │  │      subject   │ │
         │                   │                    │  │    - Match     │ │
         │                   │                    │  │      object    │ │
         │                   │                    │  │    - Match     │ │
         │                   │                    │  │      context   │ │
         │                   │                    │  │    - Check op  │ │
         │                   │                    │  │                │ │
         │                   │                    │  │ 3. Combine     │ │
         │                   │                    │  │    decisions   │ │
         │                   │                    │  │    (deny-      │ │
         │                   │                    │  │    overrides)  │ │
         │                   │                    │  └────────────────┘ │
         │                   │                    │                     │
         │                   │  Decision:         │                     │
         │                   │  {                 │                     │
         │                   │   decision: PERMIT,│                     │
         │                   │   matchedPolicy,   │                     │
         │                   │   reason           │                     │
         │                   │  }                 │                     │
         │                   │◀───────────────────│                     │
         │                   │                    │                     │
         │                   │                    │                     │
    ╔════╧═══════════════════╧════════════════════╧═══════════════════════════╗
    ║                    IF DECISION == PERMIT                                 ║
    ╚══════════════════════════════════════════════════════════════════════════╝
         │                   │                    │                     │
         │                   │  Execute action    │                     │
         │                   │  (read sensor)     │                     │
         │                   │                    │                     │
         │  Data Response    │                    │                     │
         │  {value: 25.5,    │                    │                     │
         │   unit: "celsius"}│                    │                     │
         │◀──────────────────│                    │                     │
         │                   │                    │                     │
    ╔════╧═══════════════════╧════════════════════╧═══════════════════════════╗
    ║                    IF DECISION == DENY                                   ║
    ╚══════════════════════════════════════════════════════════════════════════╝
         │                   │                    │                     │
         │  Access Denied    │                    │                     │
         │  {error: 403,     │                    │                     │
         │   reason: "..."}  │                    │                     │
         │◀──────────────────│                    │                     │
         │                   │                    │                     │
         │                   │  Log access attempt│                     │
         │                   │  (audit trail)     │                     │
         │                   │                    │                     │
```

### 6.2 Policy Creation and Anchoring

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                       POLICY CREATION AND ANCHORING                                 │
└────────────────────────────────────────────────────────────────────────────────────┘

    Admin                Backend API          Policy Service       Blockchain
         │                    │                     │                   │
         │  POST /api/policies│                     │                   │
         │  {                 │                     │                   │
         │    name: "Sensor   │                     │                   │
         │          Access",  │                     │                   │
         │    resourceType:   │                     │                   │
         │      "sensor",     │                     │                   │
         │    action: "read", │                     │                   │
         │    conditions: {   │                     │                   │
         │      subject: {...},                     │                   │
         │      object: {...},│                     │                   │
         │      environment:  │                     │                   │
         │        {...}       │                     │                   │
         │    },              │                     │                   │
         │    priority: 80    │                     │                   │
         │  }                 │                     │                   │
         │───────────────────▶│                     │                   │
         │                    │                     │                   │
         │                    │  Validate & Store   │                   │
         │                    │  (status: DRAFT)    │                   │
         │                    │                     │                   │
         │  Policy created    │                     │                   │
         │  {id, status: DRAFT}                     │                   │
         │◀───────────────────│                     │                   │
         │                    │                     │                   │
         │  POST /api/policies/dry-run              │                   │
         │  {policy, testCases}                     │                   │
         │───────────────────▶│                     │                   │
         │                    │                     │                   │
         │                    │  testPolicy()       │                   │
         │                    │────────────────────▶│                   │
         │                    │                     │                   │
         │                    │  Test results       │                   │
         │                    │◀────────────────────│                   │
         │                    │                     │                   │
         │  Dry run results   │                     │                   │
         │  {allowed: 5,      │                     │                   │
         │   denied: 2}       │                     │                   │
         │◀───────────────────│                     │                   │
         │                    │                     │                   │
         │  PATCH /api/policies/:id                 │                   │
         │  {isActive: true}  │                     │                   │
         │───────────────────▶│                     │                   │
         │                    │                     │                   │
         │                    │  Activate policy    │                   │
         │                    │                     │                   │
         │  Policy activated  │                     │                   │
         │◀───────────────────│                     │                   │
         │                    │                     │                   │
         │  POST /api/policies/:id/anchor           │                   │
         │───────────────────▶│                     │                   │
         │                    │                     │                   │
         │                    │  computeHash()      │                   │
         │                    │────────────────────▶│                   │
         │                    │                     │                   │
         │                    │  policyHash         │                   │
         │                    │◀────────────────────│                   │
         │                    │                     │                   │
         │                    │  AddPolicy Tx       │                   │
         │                    │──────────────────────────────────────▶ │
         │                    │                     │                   │
         │                    │                     │  ┌─────────────┐ │
         │                    │                     │  │ Validator:  │ │
         │                    │                     │  │ • signed    │ │
         │                    │                     │  │ • unique ID │ │
         │                    │                     │  │ • valid time│ │
         │                    │                     │  │ • has rules │ │
         │                    │                     │  └─────────────┘ │
         │                    │                     │                   │
         │                    │  txHash             │                   │
         │                    │◀──────────────────────────────────────│
         │                    │                     │                   │
         │  Policy anchored   │                     │                   │
         │  {txHash,          │                     │                   │
         │   blockchainHash}  │                     │                   │
         │◀───────────────────│                     │                   │
         │                    │                     │                   │
    ┌────┴────────────────────┴─────────────────────┴───────────────────┴────┐
    │                    POLICY NOW IMMUTABLE ON BLOCKCHAIN                   │
    └────────────────────────────────────────────────────────────────────────┘
```

---

## 7. Edge Server Flows

### 7.1 Edge Server Registration

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                        EDGE SERVER REGISTRATION                                     │
└────────────────────────────────────────────────────────────────────────────────────┘

    Admin                Backend API            Crypto Service        Database
         │                    │                      │                    │
         │  POST /api/edge-servers                   │                    │
         │  {                 │                      │                    │
         │    name: "Edge-1", │                      │                    │
         │    location: "...",│                      │                    │
         │    ipAddress,      │                      │                    │
         │    port            │                      │                    │
         │  }                 │                      │                    │
         │───────────────────▶│                      │                    │
         │                    │                      │                    │
         │                    │  generateServerId() │                    │
         │                    │─────────────────────▶│                    │
         │                    │                      │                    │
         │                    │  serverId:           │                    │
         │                    │  "edge_abc123"       │                    │
         │                    │◀─────────────────────│                    │
         │                    │                      │                    │
         │                    │  generateApiKey()    │                    │
         │                    │─────────────────────▶│                    │
         │                    │                      │                    │
         │                    │  apiKey (32 bytes)   │                    │
         │                    │◀─────────────────────│                    │
         │                    │                      │                    │
         │                    │  hashApiKey()        │                    │
         │                    │─────────────────────▶│                    │
         │                    │                      │                    │
         │                    │  apiKeyHash          │                    │
         │                    │◀─────────────────────│                    │
         │                    │                      │                    │
         │                    │  Create edge server  │                    │
         │                    │  {serverId, name,    │                    │
         │                    │   apiKeyHash,        │                    │
         │                    │   status: OFFLINE}   │                    │
         │                    │──────────────────────────────────────────▶│
         │                    │                      │                    │
         │                    │  Server created      │                    │
         │                    │◀──────────────────────────────────────────│
         │                    │                      │                    │
         │  201 Created       │                      │                    │
         │  {                 │                      │                    │
         │    ...serverData,  │                      │                    │
         │    apiKey: "..."   │  ← ONLY SHOWN ONCE  │                    │
         │  }                 │                      │                    │
         │◀───────────────────│                      │                    │
         │                    │                      │                    │
         │  ┌──────────────┐  │                      │                    │
         │  │ SAVE API KEY │  │                      │                    │
         │  │ SECURELY!    │  │                      │                    │
         │  └──────────────┘  │                      │                    │
         │                    │                      │                    │
```

### 7.2 Edge Server Heartbeat

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                          EDGE SERVER HEARTBEAT                                      │
└────────────────────────────────────────────────────────────────────────────────────┘

    Edge Server              Backend API                           Database
         │                        │                                    │
         │  ┌──────────────────┐  │                                    │
         │  │ Every 30 seconds │  │                                    │
         │  └──────────────────┘  │                                    │
         │                        │                                    │
         │  POST /api/edge-servers/:id/heartbeat                       │
         │  Headers:              │                                    │
         │    X-API-Key: <apiKey> │                                    │
         │  Body:                 │                                    │
         │  {                     │                                    │
         │    metrics: {          │                                    │
         │      cpu: 45,          │                                    │
         │      memory: 60,       │                                    │
         │      uptime: 86400     │                                    │
         │    },                  │                                    │
         │    deviceCount: 15,    │                                    │
         │    activeSessions: 12  │                                    │
         │  }                     │                                    │
         │───────────────────────▶│                                    │
         │                        │                                    │
         │                        │  ┌──────────────────┐              │
         │                        │  │ Verify API Key:  │              │
         │                        │  │ hash(apiKey) ==  │              │
         │                        │  │ stored hash?     │              │
         │                        │  └──────────────────┘              │
         │                        │                                    │
         │                        │  Update edge server                │
         │                        │  {status: ONLINE,                  │
         │                        │   lastHeartbeat: now(),            │
         │                        │   metrics: {...}}                  │
         │                        │───────────────────────────────────▶│
         │                        │                                    │
         │                        │  Updated                           │
         │                        │◀───────────────────────────────────│
         │                        │                                    │
         │  200 OK                │                                    │
         │  {                     │                                    │
         │    acknowledged: true, │                                    │
         │    serverTime: "...",  │                                    │
         │    nextHeartbeat: 30000│                                    │
         │  }                     │                                    │
         │◀───────────────────────│                                    │
         │                        │                                    │
         │                        │                                    │
    ═════════════════════ MISSED HEARTBEAT (60s) ═════════════════════
         │                        │                                    │
         │  (No heartbeat)        │                                    │
         │                        │                                    │
         │                        │  ┌──────────────────┐              │
         │                        │  │ Cron Job:        │              │
         │                        │  │ Check stale      │              │
         │                        │  │ edge servers     │              │
         │                        │  └──────────────────┘              │
         │                        │                                    │
         │                        │  Update status: OFFLINE            │
         │                        │───────────────────────────────────▶│
         │                        │                                    │
         │                        │  WebSocket Event                   │
         │                        │  "edge-server:offline"             │
         │                        │  → Dashboard                       │
         │                        │                                    │
```

---

## 8. Blockchain Integration Flows

### 8.1 Identity Verification Flow

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                       BLOCKCHAIN IDENTITY VERIFICATION                              │
└────────────────────────────────────────────────────────────────────────────────────┘

    Client                Backend API         Blockchain Service      Cardano
         │                    │                     │                    │
         │  POST /api/blockchain/verify/device      │                    │
         │  {                 │                     │                    │
         │    deviceId,       │                     │                    │
         │    publicKey       │                     │                    │
         │  }                 │                     │                    │
         │───────────────────▶│                     │                    │
         │                    │                     │                    │
         │                    │  verifyDevice()     │                    │
         │                    │────────────────────▶│                    │
         │                    │                     │                    │
         │                    │                     │  Query UTxOs       │
         │                    │                     │  at Identity       │
         │                    │                     │  Registry address  │
         │                    │                     │───────────────────▶│
         │                    │                     │                    │
         │                    │                     │  UTxO with         │
         │                    │                     │  RegistryDatum     │
         │                    │                     │◀───────────────────│
         │                    │                     │                    │
         │                    │                     │  ┌──────────────┐  │
         │                    │                     │  │ Parse Datum: │  │
         │                    │                     │  │ Find device  │  │
         │                    │                     │  │ in list      │  │
         │                    │                     │  └──────────────┘  │
         │                    │                     │                    │
         │                    │                     │  ┌──────────────┐  │
         │                    │                     │  │ Compare:     │  │
         │                    │                     │  │ publicKey == │  │
         │                    │                     │  │ stored key?  │  │
         │                    │                     │  └──────────────┘  │
         │                    │                     │                    │
         │                    │  Verification       │                    │
         │                    │  Result             │                    │
         │                    │◀────────────────────│                    │
         │                    │                     │                    │
         │  200 OK            │                     │                    │
         │  {                 │                     │                    │
         │    verified: true, │                     │                    │
         │    onChain: true,  │                     │                    │
         │    publicKeyMatch: │                     │                    │
         │      true,         │                     │                    │
         │    registeredAt:   │                     │                    │
         │      1699920000,   │                     │                    │
         │    status: "ACTIVE"│                     │                    │
         │  }                 │                     │                    │
         │◀───────────────────│                     │                    │
         │                    │                     │                    │
```

### 8.2 Transaction Building and Submission

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                    TRANSACTION BUILDING AND SUBMISSION                              │
└────────────────────────────────────────────────────────────────────────────────────┘

    Backend Service       Blockchain Service      Blockfrost           Cardano
         │                     │                      │                    │
         │  registerDevice()   │                      │                    │
         │────────────────────▶│                      │                    │
         │                     │                      │                    │
         │                     │  1. Query Current    │                    │
         │                     │     Contract UTxO    │                    │
         │                     │─────────────────────▶│                    │
         │                     │                      │                    │
         │                     │                      │  GET /addresses/   │
         │                     │                      │  {addr}/utxos      │
         │                     │                      │───────────────────▶│
         │                     │                      │                    │
         │                     │                      │  UTxO list         │
         │                     │                      │◀───────────────────│
         │                     │                      │                    │
         │                     │  UTxO data           │                    │
         │                     │◀─────────────────────│                    │
         │                     │                      │                    │
         │                     │  2. Build Transaction│                    │
         │                     │  ┌────────────────┐  │                    │
         │                     │  │ Inputs:        │  │                    │
         │                     │  │ - Contract UTxO│  │                    │
         │                     │  │ - Collateral   │  │                    │
         │                     │  │                │  │                    │
         │                     │  │ Outputs:       │  │                    │
         │                     │  │ - New UTxO     │  │                    │
         │                     │  │   with updated │  │                    │
         │                     │  │   datum        │  │                    │
         │                     │  │                │  │                    │
         │                     │  │ Redeemer:      │  │                    │
         │                     │  │ - RegisterDevice│ │                    │
         │                     │  │   {...}        │  │                    │
         │                     │  │                │  │                    │
         │                     │  │ Required       │  │                    │
         │                     │  │ Signers:       │  │                    │
         │                     │  │ - Admin VKH    │  │                    │
         │                     │  └────────────────┘  │                    │
         │                     │                      │                    │
         │                     │  3. Evaluate Fee     │                    │
         │                     │─────────────────────▶│                    │
         │                     │                      │                    │
         │                     │                      │  POST /utils/txs/  │
         │                     │                      │  evaluate          │
         │                     │                      │───────────────────▶│
         │                     │                      │                    │
         │                     │                      │  Execution units   │
         │                     │                      │◀───────────────────│
         │                     │                      │                    │
         │                     │  Fee + units         │                    │
         │                     │◀─────────────────────│                    │
         │                     │                      │                    │
         │                     │  4. Sign Transaction │                    │
         │                     │  ┌────────────────┐  │                    │
         │                     │  │ Sign with      │  │                    │
         │                     │  │ Admin          │  │                    │
         │                     │  │ Private Key    │  │                    │
         │                     │  └────────────────┘  │                    │
         │                     │                      │                    │
         │                     │  5. Submit           │                    │
         │                     │─────────────────────▶│                    │
         │                     │                      │                    │
         │                     │                      │  POST /tx/submit   │
         │                     │                      │  (CBOR bytes)      │
         │                     │                      │───────────────────▶│
         │                     │                      │                    │
         │                     │                      │                    │───┐
         │                     │                      │                    │   │
         │                     │                      │                    │ Validate
         │                     │                      │                    │ & Add to
         │                     │                      │                    │ mempool
         │                     │                      │                    │   │
         │                     │                      │                    │◀──┘
         │                     │                      │                    │
         │                     │                      │  Tx Hash           │
         │                     │                      │◀───────────────────│
         │                     │                      │                    │
         │                     │  txHash              │                    │
         │                     │◀─────────────────────│                    │
         │                     │                      │                    │
         │  txHash             │                      │                    │
         │◀────────────────────│                      │                    │
         │                     │                      │                    │
```

---

## 9. Error Handling Flows

### 9.1 Authentication Error Flow

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                         AUTHENTICATION ERROR HANDLING                               │
└────────────────────────────────────────────────────────────────────────────────────┘

    Client               Middleware              Backend API
         │                    │                       │
         │  Request with      │                       │
         │  invalid token     │                       │
         │───────────────────▶│                       │
         │                    │                       │
         │                    │  ┌─────────────────┐  │
         │                    │  │ authenticate()  │  │
         │                    │  │                 │  │
         │                    │  │ jwt.verify()    │  │
         │                    │  │  → Error!       │  │
         │                    │  └─────────────────┘  │
         │                    │                       │
         │                    │  throw AppError(     │
         │                    │    "Invalid token", │
         │                    │    401)              │
         │                    │────────────────────▶ │
         │                    │                       │
         │                    │                       │  Error Handler:
         │                    │                       │  formatError()
         │                    │                       │
         │  401 Unauthorized  │                       │
         │  {                 │                       │
         │    success: false, │                       │
         │    error: {        │                       │
         │      message:      │                       │
         │        "Invalid    │                       │
         │         token",    │                       │
         │      code:         │                       │
         │        "AUTH_ERROR"│                       │
         │    },              │                       │
         │    timestamp: "..."│                       │
         │  }                 │                       │
         │◀───────────────────────────────────────── │
         │                    │                       │
```

### 9.2 Blockchain Error Flow

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                          BLOCKCHAIN ERROR HANDLING                                  │
└────────────────────────────────────────────────────────────────────────────────────┘

    Backend API        Blockchain Service        Blockfrost         Error Handler
         │                    │                      │                    │
         │  registerDevice()  │                      │                    │
         │───────────────────▶│                      │                    │
         │                    │                      │                    │
         │                    │  Submit Tx           │                    │
         │                    │─────────────────────▶│                    │
         │                    │                      │                    │
         │                    │  400 Bad Request     │                    │
         │                    │  {                   │                    │
         │                    │   error:             │                    │
         │                    │   "ScriptFailure",   │                    │
         │                    │   message: "..."     │                    │
         │                    │  }                   │                    │
         │                    │◀─────────────────────│                    │
         │                    │                      │                    │
         │                    │  ┌────────────────┐  │                    │
         │                    │  │ Parse error:   │  │                    │
         │                    │  │ Script failed  │  │                    │
         │                    │  │ → Spend        │  │                    │
         │                    │  │   conditions   │  │                    │
         │                    │  │   not met      │  │                    │
         │                    │  └────────────────┘  │                    │
         │                    │                      │                    │
         │  throw Blockchain  │                      │                    │
         │  Error()           │                      │                    │
         │◀───────────────────│                      │                    │
         │                    │                      │                    │
         │  (Error propagates)│                      │                    │
         │─────────────────────────────────────────────────────────────▶ │
         │                    │                      │                    │
         │                    │                      │  ┌──────────────┐  │
         │                    │                      │  │ Log error:   │  │
         │                    │                      │  │ - statusCode │  │
         │                    │                      │  │ - path       │  │
         │                    │                      │  │ - userId     │  │
         │                    │                      │  │ - stack      │  │
         │                    │                      │  └──────────────┘  │
         │                    │                      │                    │
         │  502 Bad Gateway   │                      │                    │
         │  {                 │                      │                    │
         │    success: false, │                      │                    │
         │    error: {        │                      │                    │
         │      message:      │                      │                    │
         │        "Blockchain │                      │                    │
         │         transaction│                      │                    │
         │         failed",   │                      │                    │
         │      code:         │                      │                    │
         │        "BLOCKCHAIN │                      │                    │
         │         _ERROR",   │                      │                    │
         │      details: {...}│                      │                    │
         │    }               │                      │                    │
         │  }                 │                      │                    │
         │◀─────────────────────────────────────────────────────────────│
         │                    │                      │                    │
```

---

## 10. System Monitoring Flows

### 10.1 Real-time Dashboard Updates

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                        REAL-TIME DASHBOARD UPDATES                                  │
└────────────────────────────────────────────────────────────────────────────────────┘

    Dashboard            Socket.IO             Backend API            Events
         │                   │                     │                    │
         │  Connect          │                     │                    │
         │──────────────────▶│                     │                    │
         │                   │                     │                    │
         │  Authenticate     │                     │                    │
         │  {token}          │                     │                    │
         │──────────────────▶│                     │                    │
         │                   │                     │                    │
         │                   │  Verify token       │                    │
         │                   │────────────────────▶│                    │
         │                   │                     │                    │
         │                   │  User info          │                    │
         │                   │◀────────────────────│                    │
         │                   │                     │                    │
         │  Connected        │                     │                    │
         │◀──────────────────│                     │                    │
         │                   │                     │                    │
         │  Subscribe        │                     │                    │
         │  ["devices",      │                     │                    │
         │   "edge-servers", │                     │                    │
         │   "data"]         │                     │                    │
         │──────────────────▶│                     │                    │
         │                   │                     │                    │
         │                   │                     │                    │
    ════════════════════════ DEVICE REGISTERED ═══════════════════════════
         │                   │                     │                    │
         │                   │                     │  Device registered │
         │                   │                     │◀───────────────────│
         │                   │                     │                    │
         │                   │  Event: device:new  │                    │
         │                   │◀────────────────────│                    │
         │                   │                     │                    │
         │  device:new       │                     │                    │
         │  {device data}    │                     │                    │
         │◀──────────────────│                     │                    │
         │                   │                     │                    │
         │  ┌─────────────┐  │                     │                    │
         │  │ Update UI:  │  │                     │                    │
         │  │ Add device  │  │                     │                    │
         │  │ to list     │  │                     │                    │
         │  └─────────────┘  │                     │                    │
         │                   │                     │                    │
    ════════════════════════ NEW SENSOR DATA ═══════════════════════════
         │                   │                     │                    │
         │                   │                     │  Data submitted    │
         │                   │                     │◀───────────────────│
         │                   │                     │                    │
         │                   │  Event: data:new    │                    │
         │                   │◀────────────────────│                    │
         │                   │                     │                    │
         │  data:new         │                     │                    │
         │  {sensorType,     │                     │                    │
         │   value, ...}     │                     │                    │
         │◀──────────────────│                     │                    │
         │                   │                     │                    │
         │  ┌─────────────┐  │                     │                    │
         │  │ Update UI:  │  │                     │                    │
         │  │ Update chart│  │                     │                    │
         │  │ Add point   │  │                     │                    │
         │  └─────────────┘  │                     │                    │
         │                   │                     │                    │
    ════════════════════════ EDGE SERVER OFFLINE ═══════════════════════════
         │                   │                     │                    │
         │                   │                     │  Server offline    │
         │                   │                     │◀───────────────────│
         │                   │                     │                    │
         │                   │  Event:             │                    │
         │                   │  edge-server:offline│                    │
         │                   │◀────────────────────│                    │
         │                   │                     │                    │
         │  edge-server:     │                     │                    │
         │    offline        │                     │                    │
         │  {serverId}       │                     │                    │
         │◀──────────────────│                     │                    │
         │                   │                     │                    │
         │  ┌─────────────┐  │                     │                    │
         │  │ Show alert: │  │                     │                    │
         │  │ "Edge-1 is  │  │                     │                    │
         │  │  offline!"  │  │                     │                    │
         │  └─────────────┘  │                     │                    │
         │                   │                     │                    │
```

### 10.2 Audit Log Flow

```
┌────────────────────────────────────────────────────────────────────────────────────┐
│                              AUDIT LOG FLOW                                         │
└────────────────────────────────────────────────────────────────────────────────────┘

    Any Service            Audit Service                          Database
         │                      │                                     │
         │  Critical action     │                                     │
         │  occurs              │                                     │
         │                      │                                     │
         │  logAudit({          │                                     │
         │    action: "DEVICE_  │                                     │
         │            REGISTER",│                                     │
         │    resourceType:     │                                     │
         │      "device",       │                                     │
         │    resourceId:       │                                     │
         │      "device_001",   │                                     │
         │    userId: "...",    │                                     │
         │    metadata: {...}   │                                     │
         │  })                  │                                     │
         │─────────────────────▶│                                     │
         │                      │                                     │
         │                      │  ┌───────────────────┐              │
         │                      │  │ Enrich log:       │              │
         │                      │  │ • Timestamp       │              │
         │                      │  │ • IP address      │              │
         │                      │  │ • User agent      │              │
         │                      │  │ • Request ID      │              │
         │                      │  └───────────────────┘              │
         │                      │                                     │
         │                      │  INSERT AuditLog                    │
         │                      │  {...}                              │
         │                      │────────────────────────────────────▶│
         │                      │                                     │
         │                      │  Created                            │
         │                      │◀────────────────────────────────────│
         │                      │                                     │
         │  (async, non-blocking)                                     │
         │                      │                                     │
         │                      │                                     │
    ═════════════════════════ AUDIT LOG QUERY ═════════════════════════════
         │                      │                                     │
    Admin│  GET /api/audit-logs?                                      │
         │  action=DEVICE*&     │                                     │
         │  startDate=...       │                                     │
         │─────────────────────▶│                                     │
         │                      │                                     │
         │                      │  Query with filters                 │
         │                      │────────────────────────────────────▶│
         │                      │                                     │
         │                      │  Audit logs                         │
         │                      │◀────────────────────────────────────│
         │                      │                                     │
         │  200 OK              │                                     │
         │  {                   │                                     │
         │    data: [...],      │                                     │
         │    pagination: {...} │                                     │
         │  }                   │                                     │
         │◀─────────────────────│                                     │
         │                      │                                     │
```

---

## Tổng Kết

Tài liệu này đã trình bày chi tiết tất cả các sequence diagrams cho hệ thống IoT Verify Edge, bao gồm:

1. **User Authentication**: Register, Login, Token Refresh
2. **Device Management**: Registration, Activation, Status Update
3. **Session Management**: Three-phase handshake, Revocation
4. **Data Communication**: Sensor data, Batch upload, Commands
5. **Access Control**: HoBAC evaluation, Policy creation
6. **Edge Server**: Registration, Heartbeat
7. **Blockchain**: Identity verification, Transaction building
8. **Error Handling**: Auth errors, Blockchain errors
9. **Monitoring**: Real-time updates, Audit logging

Mỗi diagram hiển thị:
- Actors/Components tham gia
- Message flow chi tiết
- Internal processing logic
- Error paths và edge cases
