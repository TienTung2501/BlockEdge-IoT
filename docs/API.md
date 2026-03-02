# API Documentation

## Table of Contents

- [Overview](#overview)
- [Authentication](#authentication)
- [REST API](#rest-api)
- [WebSocket API](#websocket-api)
- [Blockchain API](#blockchain-api)
- [Error Handling](#error-handling)
- [Rate Limiting](#rate-limiting)

## Overview

The IoT Edge Authentication System provides multiple API interfaces:

1. **REST API**: HTTP endpoints for device management and access control
2. **WebSocket API**: Real-time bidirectional communication for authentication
3. **Blockchain API**: Cardano blockchain integration via Lucid Evolution

### Base URLs

```
REST API:      http://localhost:3000/api
WebSocket:     ws://localhost:3000/ws
Blockchain:    Cardano Preprod/Mainnet via Blockfrost
```

## Authentication

### Preshared Key Authentication

All devices must authenticate using a preshared key (PSK). The authentication flow:

```
1. Device → Server: AUTH_INIT { n1, H(K, N1) }
2. Server → Device: AUTH_CHALLENGE { n2, sig(N2,N1,ID), H(K,N2) }
3. Device → Server: AUTH_RESPONSE { sig(N1,N2,ID) }
4. Server → Device: AUTH_COMPLETE { success, sessionId }
```

### Session Tokens

After successful authentication, devices receive a session ID that must be included in subsequent requests:

```http
Authorization: Bearer <session-id>
```

---

## REST API

### Device Management

#### Register Device

```http
POST /api/devices
Content-Type: application/json

{
  "deviceId": "sensor-001",
  "publicKey": "hex-encoded-public-key",
  "deviceType": "temperature-sensor",
  "capabilities": ["temperature", "humidity"],
  "metadata": {
    "location": "warehouse-1",
    "manufacturer": "IoTCorp"
  }
}
```

**Response:**
```json
{
  "success": true,
  "deviceId": "sensor-001",
  "partialKey": "hex-encoded-partial-key",
  "registeredAt": 1699999999999
}
```

#### List Devices

```http
GET /api/devices
```

**Response:**
```json
{
  "devices": [
    {
      "deviceId": "sensor-001",
      "deviceType": "temperature-sensor",
      "status": "authenticated",
      "lastSeen": 1699999999999
    }
  ],
  "total": 1
}
```

#### Get Device Info

```http
GET /api/devices/:deviceId
```

**Response:**
```json
{
  "deviceId": "sensor-001",
  "publicKey": "hex-encoded-public-key",
  "deviceType": "temperature-sensor",
  "capabilities": ["temperature", "humidity"],
  "status": "authenticated",
  "registeredAt": 1699999999999,
  "lastAuthenticated": 1699999999999
}
```

#### Revoke Device

```http
DELETE /api/devices/:deviceId
```

**Response:**
```json
{
  "success": true,
  "message": "Device sensor-001 has been revoked"
}
```

### Access Control

#### Check Access

```http
POST /api/access/check
Content-Type: application/json

{
  "subjectId": "sensor-001",
  "objectId": "temperature-readings",
  "contextId": "default-context",
  "operation": "read"
}
```

**Response:**
```json
{
  "decision": "permit",
  "matchedPolicy": "sensor-read-policy",
  "matchedRule": "rule-001",
  "reason": "Policy allows sensor devices to read sensor data",
  "evaluatedAt": 1699999999999
}
```

#### List Policies

```http
GET /api/policies
```

**Response:**
```json
{
  "policies": [
    {
      "id": "sensor-read-policy",
      "name": "Sensor Read Access",
      "rulesCount": 2,
      "isActive": true,
      "validUntil": 1700000000000
    }
  ],
  "total": 1
}
```

#### Add Policy

```http
POST /api/policies
Content-Type: application/json

{
  "id": "new-policy",
  "name": "New Access Policy",
  "rules": [
    {
      "id": "rule-001",
      "name": "Allow read access",
      "subjectConditions": [
        {
          "attributeId": "deviceType",
          "operator": "eq",
          "expectedValue": "sensor"
        }
      ],
      "objectConditions": [],
      "contextConditions": [],
      "allowedOperations": ["read"],
      "effect": true,
      "priority": 10
    }
  ],
  "combiningAlgorithm": "deny-overrides",
  "validFrom": 1699999999999,
  "validUntil": 1700999999999,
  "isActive": true,
  "version": 1
}
```

### Statistics

#### Get Server Stats

```http
GET /api/stats
```

**Response:**
```json
{
  "registeredDevices": 10,
  "authenticatedDevices": 8,
  "activeSessions": 6,
  "totalAuthentications": 150,
  "successfulAuthentications": 145,
  "failedAuthentications": 5,
  "accessDecisions": {
    "permit": 1200,
    "deny": 50,
    "indeterminate": 5
  },
  "uptime": 86400
}
```

#### Get Active Sessions

```http
GET /api/sessions
```

**Response:**
```json
{
  "sessions": [
    {
      "sessionId": "hex-encoded-session-id",
      "deviceId": "sensor-001",
      "createdAt": 1699999999999,
      "expiresAt": 1700003599999,
      "state": "active"
    }
  ],
  "total": 6
}
```

---

## WebSocket API

### Connection

```javascript
const ws = new WebSocket('ws://localhost:3000/ws');

ws.onopen = () => {
  console.log('Connected to edge server');
};

ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  handleMessage(message);
};
```

### Message Types

#### Authentication Messages

##### AUTH_INIT (Device → Server)

```json
{
  "type": "AUTH_INIT",
  "senderId": "sensor-001",
  "receiverId": "edge-server-001",
  "timestamp": 1699999999999,
  "nonce": "hex-encoded-nonce",
  "payload": {
    "n1": "hex-encoded-random-nonce",
    "hashKN1": "hex-encoded-hash"
  }
}
```

##### AUTH_CHALLENGE (Server → Device)

```json
{
  "type": "AUTH_CHALLENGE",
  "senderId": "edge-server-001",
  "receiverId": "sensor-001",
  "timestamp": 1699999999999,
  "nonce": "hex-encoded-n2",
  "payload": {
    "n2": "hex-encoded-random-nonce",
    "signature": "hex-encoded-signature",
    "hashKN2": "hex-encoded-hash",
    "nodeId": "edge-server-001"
  }
}
```

##### AUTH_RESPONSE (Device → Server)

```json
{
  "type": "AUTH_RESPONSE",
  "senderId": "sensor-001",
  "receiverId": "edge-server-001",
  "timestamp": 1699999999999,
  "payload": {
    "signature": "hex-encoded-signature",
    "userId": "sensor-001"
  }
}
```

##### AUTH_COMPLETE (Server → Device)

```json
{
  "type": "AUTH_COMPLETE",
  "senderId": "edge-server-001",
  "receiverId": "sensor-001",
  "timestamp": 1699999999999,
  "payload": {
    "success": true,
    "message": "Mutual authentication successful"
  }
}
```

#### Session Messages

##### SESSION_INIT (Device → Server)

```json
{
  "type": "SESSION_INIT",
  "senderId": "sensor-001",
  "receiverId": "edge-server-001",
  "timestamp": 1699999999999,
  "payload": {
    "commitmentHash": "hex-encoded-hash",
    "initiatorId": "sensor-001",
    "timestamp": 1699999999999,
    "expiry": 1700003599999
  }
}
```

##### SESSION_ACCEPT (Server → Device)

```json
{
  "type": "SESSION_ACCEPT",
  "senderId": "edge-server-001",
  "receiverId": "sensor-001",
  "timestamp": 1699999999999,
  "payload": {
    "commitmentHash": "hex-encoded-hash",
    "sessionId": "hex-encoded-session-id"
  }
}
```

#### Data Messages

##### ENCRYPTED_DATA (Bidirectional)

```json
{
  "type": "ENCRYPTED_DATA",
  "senderId": "sensor-001",
  "receiverId": "edge-server-001",
  "timestamp": 1699999999999,
  "payload": {
    "ciphertext": "hex-encoded-ciphertext",
    "tag": "hex-encoded-auth-tag",
    "nonce": "hex-encoded-nonce",
    "sessionId": "hex-encoded-session-id"
  }
}
```

#### Error Messages

```json
{
  "type": "ERROR",
  "senderId": "edge-server-001",
  "receiverId": "sensor-001",
  "timestamp": 1699999999999,
  "payload": {
    "code": "AUTH_FAILED",
    "message": "Invalid authentication hash"
  }
}
```

### Error Codes

| Code | Description |
|------|-------------|
| `AUTH_FAILED` | Authentication verification failed |
| `SESSION_EXPIRED` | Session has expired |
| `SESSION_NOT_FOUND` | Session ID not found |
| `ACCESS_DENIED` | Access control denied operation |
| `INVALID_MESSAGE` | Malformed message format |
| `RATE_LIMITED` | Too many requests |

---

## Blockchain API

### BlockchainClient

```typescript
import { BlockchainClient } from './src/blockchain/client.js';

const client = new BlockchainClient({
  network: 'Preprod',
  blockfrostKey: 'your-api-key'
});
```

### Methods

#### Register Device On-Chain

```typescript
const txHash = await client.registerDevice({
  deviceId: 'sensor-001',
  publicKey: 'hex-public-key',
  deviceType: 'temperature-sensor',
  capabilities: ['temperature'],
  metadata: { location: 'zone-a' }
});
```

#### Verify Device On-Chain

```typescript
const isValid = await client.verifyDevice('sensor-001', 'signature');
```

#### Revoke Device

```typescript
const txHash = await client.revokeDevice('sensor-001');
```

#### Initiate Session On-Chain

```typescript
const txHash = await client.initiateSession({
  sessionId: 'hex-session-id',
  initiatorId: 'sensor-001',
  responderId: 'edge-server-001',
  commitment: 'hex-commitment-hash',
  expiry: Date.now() + 3600000
});
```

#### Add Policy On-Chain

```typescript
const txHash = await client.addPolicy({
  policyId: 'policy-001',
  name: 'Sensor Access',
  rules: [...],
  version: 1
});
```

---

## Error Handling

### HTTP Status Codes

| Status | Meaning |
|--------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden (Access Denied) |
| 404 | Not Found |
| 409 | Conflict (e.g., duplicate device) |
| 429 | Too Many Requests |
| 500 | Internal Server Error |

### Error Response Format

```json
{
  "error": {
    "code": "DEVICE_NOT_FOUND",
    "message": "Device with ID 'sensor-999' not found",
    "details": {
      "deviceId": "sensor-999"
    }
  }
}
```

---

## Rate Limiting

### Limits

| Endpoint | Limit |
|----------|-------|
| Authentication | 10/minute per device |
| Device Registration | 5/minute per IP |
| Access Checks | 100/minute per device |
| Data Messages | 1000/minute per session |

### Rate Limit Headers

```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1699999999
```

### Rate Limit Exceeded Response

```json
{
  "error": {
    "code": "RATE_LIMITED",
    "message": "Rate limit exceeded. Try again in 60 seconds.",
    "retryAfter": 60
  }
}
```

---

## Examples

### Complete Authentication Flow

```typescript
import { IoTDevice } from './src/device/iot-device.js';
import { generateKey } from './src/crypto/chacha20.js';

// Initialize device
const device = new IoTDevice({
  deviceId: 'sensor-001',
  deviceType: 'temperature-sensor',
  capabilities: ['temperature', 'humidity'],
  presharedKey: generateKey()
});

// Connect
await device.connect('ws://localhost:3000');

// Authenticate
await device.authenticate();

// Establish session
await device.establishSession();

// Send encrypted data
await device.sendSensorReading({
  temperature: 23.5,
  humidity: 65,
  timestamp: Date.now()
});

// Disconnect
await device.disconnect();
```

### Access Control Evaluation

```typescript
import { HoBACManager, EntityType, Operator, OperationType } from './src/access-control/hobac.js';

const hobac = new HoBACManager();

// Setup entities
hobac.registerEntity({
  id: 'sensor-001',
  type: EntityType.SUBJECT,
  attributes: [
    { id: 'role', name: 'Role', value: 'sensor', type: 'string' }
  ],
  isComposite: false
});

hobac.registerEntity({
  id: 'data-001',
  type: EntityType.OBJECT,
  attributes: [
    { id: 'type', name: 'Type', value: 'sensor-reading', type: 'string' }
  ],
  isComposite: false
});

// Add policy
hobac.addPolicy({
  id: 'policy-001',
  name: 'Sensor Read Policy',
  rules: [{
    id: 'rule-001',
    name: 'Allow sensors to read',
    subjectConditions: [
      { attributeId: 'role', operator: Operator.EQUALS, expectedValue: 'sensor' }
    ],
    objectConditions: [],
    contextConditions: [],
    allowedOperations: [OperationType.READ],
    effect: true,
    priority: 10
  }],
  combiningAlgorithm: CombiningAlgorithm.DENY_OVERRIDES,
  validFrom: Date.now(),
  validUntil: Date.now() + 86400000,
  isActive: true,
  version: 1
});

// Evaluate
const result = hobac.evaluateAccess({
  id: 'req-001',
  subjectId: 'sensor-001',
  objectId: 'data-001',
  contextId: 'ctx-001',
  operation: OperationType.READ,
  timestamp: Date.now()
});

console.log(result.decision); // 'permit'
```
