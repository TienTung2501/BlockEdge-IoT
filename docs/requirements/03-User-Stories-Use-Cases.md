# User Stories & Use Cases

## IoT Verify Edge - Hệ thống Xác thực và Ủy quyền Bảo mật cho IoT

| Thông tin tài liệu | |
|-------------------|---|
| **Phiên bản** | 1.0.0 |
| **Ngày tạo** | 2024-01-22 |
| **Cập nhật lần cuối** | 2024-02-05 |
| **Trạng thái** | Approved |
| **Tài liệu tham chiếu** | BRD v1.0, SRS v1.0 |

---

## Mục lục

1. [Giới thiệu](#1-giới-thiệu)
2. [Nhóm người dùng (User Personas)](#2-nhóm-người-dùng-user-personas)
3. [Epic và User Stories](#3-epic-và-user-stories)
4. [Use Cases chi tiết](#4-use-cases-chi-tiết)
5. [User Journey Maps](#5-user-journey-maps)
6. [Edge Cases và Exception Flows](#6-edge-cases-và-exception-flows)
7. [Acceptance Criteria Matrix](#7-acceptance-criteria-matrix)
8. [Phụ lục](#8-phụ-lục)

---

## 1. Giới thiệu

### 1.1 Mục đích

Tài liệu này mô tả chi tiết các User Stories và Use Cases của hệ thống IoT Verify Edge, phục vụ:

- Làm rõ yêu cầu từ góc độ người dùng
- Hướng dẫn development team về expected behavior
- Cơ sở để tạo acceptance tests
- Tài liệu training cho người dùng mới

### 1.2 Format User Story

```
AS A [user role]
I WANT TO [action/goal]
SO THAT [business value/benefit]
```

### 1.3 Format Use Case

```
Use Case ID: UC-XXX-NNN
Title: [Descriptive title]
Primary Actor: [Main user]
Preconditions: [What must be true before]
Postconditions: [What will be true after]
Main Flow: [Step-by-step happy path]
Alternative Flows: [Variations]
Exception Flows: [Error handling]
```

---

## 2. Nhóm người dùng (User Personas)

### 2.1 Super Administrator

| Thuộc tính | Giá trị |
|------------|---------|
| **Tên** | Super Administrator |
| **ID** | PERSONA-001 |
| **Mô tả** | Quản trị viên cao nhất của platform, có toàn quyền trên hệ thống |
| **Mục tiêu chính** | Quản lý tổ chức, users, cấu hình hệ thống, giám sát bảo mật toàn cục |

**Đặc điểm:**
- Kỹ thuật cao, hiểu rõ kiến trúc hệ thống
- Ưu tiên bảo mật và compliance
- Cần visibility toàn diện

**Permissions:**
- Tất cả quyền trong hệ thống
- Quản lý organizations
- Cấu hình hệ thống toàn cục
- Xem audit logs toàn bộ

---

### 2.2 Organization Administrator

| Thuộc tính | Giá trị |
|------------|---------|
| **Tên** | Organization Administrator |
| **ID** | PERSONA-002 |
| **Mô tả** | Quản trị viên của một tổ chức/công ty sử dụng platform |
| **Mục tiêu chính** | Quản lý devices, users, policies trong phạm vi tổ chức |

**Đặc điểm:**
- Hiểu nghiệp vụ của tổ chức
- Cần giao diện đơn giản, trực quan
- Quan tâm đến operational efficiency

**Permissions:**
- Quản lý users trong organization
- Quản lý devices trong organization
- Tạo và quản lý access policies
- Xem reports và analytics

---

### 2.3 Operator

| Thuộc tính | Giá trị |
|------------|---------|
| **Tên** | Operator |
| **ID** | PERSONA-003 |
| **Mô tả** | Nhân viên vận hành hệ thống IoT hàng ngày |
| **Mục tiêu chính** | Giám sát thiết bị, xử lý alerts, troubleshooting cơ bản |

**Đặc điểm:**
- Làm việc theo ca, cần responsive UI
- Ưu tiên real-time monitoring
- Cần quick actions cho common tasks

**Permissions:**
- Xem danh sách và trạng thái devices
- Xem alerts và notifications
- Thực hiện basic commands (restart, refresh)
- Tạo tickets/reports

---

### 2.4 IoT Developer

| Thuộc tính | Giá trị |
|------------|---------|
| **Tên** | IoT Developer |
| **ID** | PERSONA-004 |
| **Mô tả** | Nhà phát triển firmware/software cho thiết bị IoT |
| **Mục tiêu chính** | Tích hợp SDK, debug, test devices |

**Đặc điểm:**
- Kỹ thuật cao, cần API documentation tốt
- Cần sandbox/test environment
- Quan tâm đến performance và resource usage

**Permissions:**
- Truy cập API với rate limits
- Đăng ký test devices
- Xem logs và metrics của devices mình quản lý
- Access SDK và documentation

---

### 2.5 IoT Device (Machine Actor)

| Thuộc tính | Giá trị |
|------------|---------|
| **Tên** | IoT Device |
| **ID** | PERSONA-005 |
| **Mô tả** | Thiết bị IoT (sensor, actuator, gateway) |
| **Mục tiêu chính** | Xác thực, gửi/nhận dữ liệu một cách bảo mật |

**Đặc điểm:**
- Tài nguyên hạn chế (RAM, CPU, power)
- Hoạt động 24/7
- Có thể mất kết nối tạm thời

**Permissions:**
- Tự xác thực với hệ thống
- Gửi dữ liệu telemetry
- Nhận commands (nếu được phép)
- Request session key rotation

---

## 3. Epic và User Stories

### 3.1 Epic: Device Lifecycle Management

> *Quản lý vòng đời thiết bị từ đăng ký đến retirement*

#### US-DLM-001: Register New Device

```
AS A Organization Administrator
I WANT TO register a new IoT device to the system
SO THAT the device can be authenticated and managed securely

ACCEPTANCE CRITERIA:
✓ Can input device details (name, type, public key)
✓ System generates unique device ID
✓ Device identity is recorded on blockchain
✓ Registration token is generated for device activation
✓ Device appears in device list with "pending" status
✓ Email notification sent to admin

STORY POINTS: 5
PRIORITY: P0
```

---

#### US-DLM-002: Activate Device via QR Code

```
AS A Operator
I WANT TO activate a registered device by scanning its QR code
SO THAT I can quickly onboard devices on the factory floor

ACCEPTANCE CRITERIA:
✓ Mobile app can scan QR code on device
✓ QR contains device ID and public key
✓ App verifies QR signature
✓ Device status changes to "active"
✓ Session key is issued to device
✓ Confirmation shown on mobile app

STORY POINTS: 8
PRIORITY: P1
```

---

#### US-DLM-003: View Device Status

```
AS A Operator
I WANT TO see real-time status of all devices
SO THAT I can quickly identify devices that need attention

ACCEPTANCE CRITERIA:
✓ Dashboard shows list of all devices
✓ Each device shows: name, type, status, last seen
✓ Status updates in real-time (< 5 seconds)
✓ Can filter by status (online, offline, error)
✓ Can search by device name or ID
✓ Color coding for quick visual identification

STORY POINTS: 5
PRIORITY: P0
```

---

#### US-DLM-004: Deactivate Device

```
AS A Organization Administrator  
I WANT TO deactivate a device that is no longer in use
SO THAT it cannot access the system and resources are freed

ACCEPTANCE CRITERIA:
✓ Can select device and choose "Deactivate"
✓ Confirmation dialog requires reason
✓ All active sessions are terminated
✓ Device status changes to "inactive"
✓ Device cannot authenticate after deactivation
✓ Audit log records the action

STORY POINTS: 3
PRIORITY: P0
```

---

#### US-DLM-005: Bulk Device Import

```
AS A Organization Administrator
I WANT TO import multiple devices from a CSV file
SO THAT I can quickly onboard a large fleet of devices

ACCEPTANCE CRITERIA:
✓ Can upload CSV file with device details
✓ System validates CSV format
✓ Preview shows devices to be imported
✓ Can select/deselect individual devices
✓ Progress bar during import
✓ Summary report of successful/failed imports

STORY POINTS: 8
PRIORITY: P2
```

---

### 3.2 Epic: Authentication & Security

> *Đảm bảo xác thực an toàn cho devices và users*

#### US-AUTH-001: Device Challenge-Response Auth

```
AS A IoT Device
I WANT TO authenticate using my private key
SO THAT I can prove my identity without exposing secrets

ACCEPTANCE CRITERIA:
✓ Device sends auth request with device_id
✓ System returns random challenge (nonce)
✓ Device signs nonce with private key
✓ System verifies signature against blockchain
✓ Session key issued on success
✓ Failed attempts are logged

STORY POINTS: 13
PRIORITY: P0
```

---

#### US-AUTH-002: User Login with MFA

```
AS A Organization Administrator
I WANT TO login with multi-factor authentication
SO THAT my account is protected even if password is compromised

ACCEPTANCE CRITERIA:
✓ Enter email and password
✓ If MFA enabled, prompt for TOTP code
✓ Support authenticator apps (Google, Microsoft, Authy)
✓ Backup codes available
✓ Session created on successful auth
✓ Login attempt logged

STORY POINTS: 8
PRIORITY: P1
```

---

#### US-AUTH-003: API Key Management

```
AS A IoT Developer
I WANT TO generate and manage API keys
SO THAT I can access the API programmatically

ACCEPTANCE CRITERIA:
✓ Can generate new API key with description
✓ Key shown once, then hashed
✓ Can set expiration date
✓ Can set permissions/scopes
✓ Can revoke key immediately
✓ Usage statistics shown per key

STORY POINTS: 5
PRIORITY: P1
```

---

#### US-AUTH-004: Session Key Rotation

```
AS A System (Automatic)
I WANT TO automatically rotate session keys
SO THAT the impact of key compromise is minimized

ACCEPTANCE CRITERIA:
✓ New key generated before current expires
✓ Old key valid for grace period (5 min)
✓ Device receives new key encrypted
✓ Seamless transition without message loss
✓ Rotation logged for audit

STORY POINTS: 8
PRIORITY: P0
```

---

#### US-AUTH-005: Suspicious Activity Alert

```
AS A Security Officer
I WANT TO be alerted about suspicious authentication activity
SO THAT I can investigate potential security threats

ACCEPTANCE CRITERIA:
✓ Alert on: 5+ failed auth attempts
✓ Alert on: auth from new IP/location
✓ Alert on: unusual authentication time
✓ Alert on: multiple concurrent sessions
✓ Email and dashboard notification
✓ One-click to investigate/block

STORY POINTS: 8
PRIORITY: P1
```

---

### 3.3 Epic: Access Control (HoBAC)

> *Kiểm soát ai có thể làm gì với thiết bị nào*

#### US-AC-001: Create Access Policy

```
AS A Organization Administrator
I WANT TO create access control policies
SO THAT I can define who can access which devices

ACCEPTANCE CRITERIA:
✓ Visual policy builder with drag-drop
✓ Select subjects (users, roles, groups)
✓ Select resources (devices, types, tags)
✓ Select actions (read, write, execute)
✓ Add conditions (time, IP, MFA)
✓ Preview policy before save

STORY POINTS: 13
PRIORITY: P0
```

---

#### US-AC-002: Test Policy (Dry Run)

```
AS A Organization Administrator
I WANT TO test a policy before activating it
SO THAT I can verify it works as intended

ACCEPTANCE CRITERIA:
✓ Select policy to test
✓ Choose test subject and resource
✓ System evaluates and shows result
✓ Shows which policy rules matched
✓ Shows any conflicts detected
✓ Can save test case for regression

STORY POINTS: 5
PRIORITY: P1
```

---

#### US-AC-003: Inherit Policies from Parent

```
AS A System
I WANT TO apply parent organization policies to child entities
SO THAT policies cascade down the hierarchy

ACCEPTANCE CRITERIA:
✓ Child automatically inherits parent policies
✓ Child can override with more specific rules
✓ Deny always takes precedence
✓ Visual indicator for inherited vs local
✓ Can view effective policies

STORY POINTS: 8
PRIORITY: P1
```

---

#### US-AC-004: Emergency Access Override

```
AS A Super Administrator
I WANT TO grant emergency access bypassing normal policies
SO THAT critical situations can be handled quickly

ACCEPTANCE CRITERIA:
✓ Require strong authentication
✓ Time-limited access (max 4 hours)
✓ Logged with reason
✓ Notification sent to security team
✓ Automatic revocation after expiry
✓ Full audit trail

STORY POINTS: 5
PRIORITY: P1
```

---

### 3.4 Epic: Monitoring & Alerts

> *Giám sát hệ thống và cảnh báo kịp thời*

#### US-MON-001: Real-time Dashboard

```
AS A Operator
I WANT TO see a real-time dashboard of system status
SO THAT I can monitor the health of the IoT ecosystem

ACCEPTANCE CRITERIA:
✓ Total devices count (online/offline/error)
✓ Messages processed (per minute)
✓ Authentication success/failure rate
✓ System health indicators
✓ Recent alerts
✓ Auto-refresh every 5 seconds

STORY POINTS: 8
PRIORITY: P0
```

---

#### US-MON-002: Device Telemetry Charts

```
AS A Operator
I WANT TO view historical telemetry data for a device
SO THAT I can analyze trends and detect anomalies

ACCEPTANCE CRITERIA:
✓ Select device and time range
✓ Show line chart of selected metrics
✓ Support multiple metrics overlay
✓ Zoom and pan capabilities
✓ Export data as CSV
✓ Compare with other devices

STORY POINTS: 8
PRIORITY: P1
```

---

#### US-MON-003: Configure Alert Rules

```
AS A Organization Administrator
I WANT TO configure custom alert rules
SO THAT I am notified when specific conditions occur

ACCEPTANCE CRITERIA:
✓ Define condition (metric, threshold, duration)
✓ Set severity (info, warning, critical)
✓ Choose notification channels (email, SMS, webhook)
✓ Set notification frequency (immediate, digest)
✓ Test alert rule
✓ Enable/disable without deleting

STORY POINTS: 8
PRIORITY: P1
```

---

#### US-MON-004: Acknowledge Alert

```
AS A Operator
I WANT TO acknowledge an alert
SO THAT the team knows someone is handling it

ACCEPTANCE CRITERIA:
✓ One-click acknowledge
✓ Optional note/comment
✓ Assigned to acknowledging user
✓ Alert status changes to "acknowledged"
✓ No repeat notifications
✓ Can escalate if unresolved

STORY POINTS: 3
PRIORITY: P1
```

---

### 3.5 Epic: Mobile App Features

> *Quản lý IoT on-the-go*

#### US-MOB-001: Mobile Dashboard

```
AS A Operator (Mobile)
I WANT TO view dashboard on my phone
SO THAT I can monitor devices while on the move

ACCEPTANCE CRITERIA:
✓ Optimized for small screens
✓ Key metrics visible at glance
✓ Pull-to-refresh
✓ Works on 4G network
✓ Battery efficient
✓ Push notifications for alerts

STORY POINTS: 8
PRIORITY: P1
```

---

#### US-MOB-002: QR Code Pairing

```
AS A Operator (Mobile)
I WANT TO pair a device by scanning its QR code
SO THAT I can quickly add devices in the field

ACCEPTANCE CRITERIA:
✓ Open camera from app
✓ Auto-detect QR code
✓ Validate QR signature
✓ Show device details for confirmation
✓ One-tap to activate
✓ Success/failure feedback

STORY POINTS: 5
PRIORITY: P1
```

---

#### US-MOB-003: Offline Device List

```
AS A Operator (Mobile)
I WANT TO view my device list offline
SO THAT I can reference devices without internet

ACCEPTANCE CRITERIA:
✓ Device list cached locally
✓ Clear indicator when offline
✓ Last sync timestamp shown
✓ Auto-sync when online
✓ Manual sync option

STORY POINTS: 5
PRIORITY: P2
```

---

## 4. Use Cases chi tiết

### UC-001: Device Registration and Activation

```
┌─────────────────────────────────────────────────────────────────────────┐
│                  USE CASE: DEVICE REGISTRATION & ACTIVATION             │
├─────────────────────────────────────────────────────────────────────────┤
│ ID          │ UC-001                                                    │
│ Title       │ Register and Activate IoT Device                         │
│ Actors      │ Organization Admin, IoT Device, System                   │
│ Priority    │ P0 - Critical                                            │
└─────────────────────────────────────────────────────────────────────────┘
```

**Preconditions:**
1. Admin is logged in with appropriate permissions
2. Device has generated Ed25519 key pair
3. Device is connected to network
4. Blockchain network is available

**Postconditions (Success):**
1. Device is registered in database
2. Device identity exists on blockchain
3. Device status is "active"
4. Device has valid session key
5. Audit log entry created

**Main Flow (Happy Path):**

```
┌────────┐          ┌────────┐          ┌────────┐          ┌──────────┐
│ Admin  │          │ Backend│          │Blockchain         │  Device  │
└───┬────┘          └───┬────┘          └────┬───┘          └────┬─────┘
    │                   │                    │                    │
    │ 1. Register Device│                    │                    │
    │   (name, type,    │                    │                    │
    │    public_key)    │                    │                    │
    │──────────────────>│                    │                    │
    │                   │                    │                    │
    │                   │ 2. Validate Input  │                    │
    │                   │   Check uniqueness │                    │
    │                   │                    │                    │
    │                   │ 3. Create Identity │                    │
    │                   │    Transaction     │                    │
    │                   │───────────────────>│                    │
    │                   │                    │                    │
    │                   │ 4. Tx Confirmed    │                    │
    │                   │<───────────────────│                    │
    │                   │                    │                    │
    │ 5. Registration   │                    │                    │
    │    Success        │                    │                    │
    │    + Token        │                    │                    │
    │<──────────────────│                    │                    │
    │                   │                    │                    │
    │ 6. Provide Token  │                    │                    │
    │   to Device       │                    │                    │
    │   (manual/QR)     │                    │                    │
    │───────────────────────────────────────────────────────────>│
    │                   │                    │                    │
    │                   │      7. Activation Request              │
    │                   │         (device_id, token, signature)   │
    │                   │<────────────────────────────────────────│
    │                   │                    │                    │
    │                   │ 8. Verify Token    │                    │
    │                   │ 9. Verify Sig vs   │                    │
    │                   │    Blockchain PK   │                    │
    │                   │───────────────────>│                    │
    │                   │                    │                    │
    │                   │ 10. Generate       │                    │
    │                   │     Session Key    │                    │
    │                   │                    │                    │
    │                   │      11. Activation Success             │
    │                   │          + Session Key (encrypted)      │
    │                   │─────────────────────────────────────────>
    │                   │                    │                    │
    │ 12. Device Active │                    │                    │
    │     Notification  │                    │                    │
    │<──────────────────│                    │                    │
    │                   │                    │                    │
```

**Steps (Detailed):**

| Step | Actor | Action | System Response | Data |
|------|-------|--------|-----------------|------|
| 1 | Admin | Submit registration form | Validate input | name, type, public_key |
| 2 | System | Check uniqueness | Reject if duplicate | - |
| 3 | System | Create blockchain tx | Submit to network | identity data |
| 4 | Blockchain | Confirm transaction | Return tx hash | tx_hash |
| 5 | System | Generate registration token | Return to admin | device_id, token |
| 6 | Admin | Provide token to device | - | token (via QR/manual) |
| 7 | Device | Send activation request | Receive request | device_id, token, sig |
| 8 | System | Verify token | Check validity | - |
| 9 | System | Verify signature | Query blockchain | public_key |
| 10 | System | Generate session key | Store session | session_key |
| 11 | System | Send encrypted key | Encrypt with device PK | encrypted_key |
| 12 | System | Notify admin | Send notification | device status |

**Alternative Flows:**

**AF-1: Device Already Exists**
- At Step 2, if device_id or public_key exists
- Return error: "Device already registered"
- Admin can search for existing device

**AF-2: Bulk Registration**
- At Step 1, admin uploads CSV
- System processes each device
- Returns summary report

**AF-3: Re-activation**
- Device was previously deactivated
- Admin can choose to reactivate
- System reissues session key

**Exception Flows:**

**EF-1: Blockchain Unavailable**
```
At Step 3:
1. System detects blockchain timeout
2. Queue transaction for retry
3. Set device status to "pending_blockchain"
4. Return partial success to admin
5. Background job retries transaction
6. On success, update status and notify
```

**EF-2: Token Expired**
```
At Step 8:
1. Token validation fails (expired)
2. Return error to device
3. Log security event
4. Admin can regenerate token
```

**EF-3: Signature Verification Failed**
```
At Step 9:
1. Signature does not match
2. Return error to device
3. Log security event (potential attack)
4. After 10 failures, flag device for review
5. Alert security team
```

---

### UC-002: Device Authentication

```
┌─────────────────────────────────────────────────────────────────────────┐
│                  USE CASE: DEVICE AUTHENTICATION                        │
├─────────────────────────────────────────────────────────────────────────┤
│ ID          │ UC-002                                                    │
│ Title       │ Authenticate IoT Device using Challenge-Response         │
│ Actors      │ IoT Device, Edge Server, Backend                         │
│ Priority    │ P0 - Critical                                            │
└─────────────────────────────────────────────────────────────────────────┘
```

**Preconditions:**
1. Device is registered and activated
2. Device has valid private key
3. Edge Server is online
4. Device can reach Edge Server

**Postconditions (Success):**
1. Device is authenticated
2. Session key is established
3. Encrypted channel is ready
4. Auth event logged

**Main Flow:**

```
┌────────┐          ┌───────────┐          ┌────────┐          ┌──────────┐
│ Device │          │Edge Server│          │ Backend│          │Blockchain│
└───┬────┘          └─────┬─────┘          └───┬────┘          └────┬─────┘
    │                     │                    │                    │
    │ 1. AUTH_REQUEST     │                    │                    │
    │ {device_id}         │                    │                    │
    │────────────────────>│                    │                    │
    │                     │                    │                    │
    │                     │ 2. GET_CHALLENGE   │                    │
    │                     │ {device_id}        │                    │
    │                     │───────────────────>│                    │
    │                     │                    │                    │
    │                     │                    │ 3. Lookup device   │
    │                     │                    │ 4. Verify status   │
    │                     │                    │────────────────────>
    │                     │                    │                    │
    │                     │                    │ 5. Get public key  │
    │                     │                    │<────────────────────
    │                     │                    │                    │
    │                     │                    │ 6. Generate nonce  │
    │                     │                    │    (256-bit random)│
    │                     │                    │                    │
    │                     │ 7. CHALLENGE       │                    │
    │                     │ {nonce, ts, ttl}   │                    │
    │                     │<───────────────────│                    │
    │                     │                    │                    │
    │ 8. CHALLENGE        │                    │                    │
    │ {nonce, ts, ttl}    │                    │                    │
    │<────────────────────│                    │                    │
    │                     │                    │                    │
    │ 9. Sign(nonce,      │                    │                    │
    │    private_key)     │                    │                    │
    │                     │                    │                    │
    │ 10. AUTH_RESPONSE   │                    │                    │
    │ {device_id, sig}    │                    │                    │
    │────────────────────>│                    │                    │
    │                     │                    │                    │
    │                     │ 11. VERIFY         │                    │
    │                     │ {device_id, nonce, │                    │
    │                     │  signature}        │                    │
    │                     │───────────────────>│                    │
    │                     │                    │                    │
    │                     │                    │ 12. Verify sig     │
    │                     │                    │     with public_key│
    │                     │                    │                    │
    │                     │                    │ 13. Generate       │
    │                     │                    │     session_key    │
    │                     │                    │                    │
    │                     │ 14. SESSION_KEY    │                    │
    │                     │ {key, expires}     │                    │
    │                     │<───────────────────│                    │
    │                     │                    │                    │
    │                     │ 15. Store session  │                    │
    │                     │     in memory      │                    │
    │                     │                    │                    │
    │ 16. AUTH_SUCCESS    │                    │                    │
    │ {session_key_enc}   │                    │                    │
    │<────────────────────│                    │                    │
    │                     │                    │                    │
    │ 17. Decrypt         │                    │                    │
    │     session_key     │                    │                    │
    │                     │                    │                    │
    │═══ ENCRYPTED CHANNEL ESTABLISHED ════════════════════════════│
    │                     │                    │                    │
```

**Timing Requirements:**

| Step | Max Duration | Action on Timeout |
|------|--------------|-------------------|
| 1-8 | 2 seconds | Retry with backoff |
| 8-10 | 60 seconds (TTL) | Request new challenge |
| 10-16 | 5 seconds | Log and disconnect |

---

### UC-003: Encrypted Data Transmission

```
┌─────────────────────────────────────────────────────────────────────────┐
│                  USE CASE: ENCRYPTED DATA TRANSMISSION                  │
├─────────────────────────────────────────────────────────────────────────┤
│ ID          │ UC-003                                                    │
│ Title       │ Send Encrypted Telemetry Data                            │
│ Actors      │ IoT Device, Edge Server                                  │
│ Priority    │ P0 - Critical                                            │
└─────────────────────────────────────────────────────────────────────────┘
```

**Preconditions:**
1. Device is authenticated (UC-002 completed)
2. Valid session key exists
3. Connection to Edge Server established

**Main Flow:**

```
Device                                Edge Server
   │                                       │
   │ 1. Prepare telemetry data             │
   │    {temperature: 25.5,                │
   │     humidity: 60.2,                   │
   │     timestamp: ...}                   │
   │                                       │
   │ 2. Serialize to bytes                 │
   │                                       │
   │ 3. Generate unique nonce              │
   │    (12 bytes, counter-based)          │
   │                                       │
   │ 4. Encrypt with ChaCha20-Poly1305     │
   │    key = session_key                  │
   │    aad = device_id || timestamp       │
   │                                       │
   │ 5. Send encrypted message             │
   │    [nonce][ciphertext][tag]           │
   │────────────────────────────────────────>
   │                                       │
   │                    6. Extract nonce, ciphertext, tag
   │                                       │
   │                    7. Lookup session by device_id
   │                                       │
   │                    8. Verify nonce not reused
   │                                       │
   │                    9. Decrypt with session_key
   │                                       │
   │                   10. Verify tag (authentication)
   │                                       │
   │                   11. Process telemetry
   │                                       │
   │                   12. Acknowledge
   │ <──────────────────────────────────────
   │                                       │
```

**Message Format:**

```
┌──────────────────────────────────────────────────────────────────────┐
│                        ENCRYPTED MESSAGE                             │
├──────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  Byte 0-11:   Nonce (12 bytes)                                       │
│  Byte 12-13:  Message type (2 bytes)                                 │
│  Byte 14-17:  Sequence number (4 bytes)                              │
│  Byte 18-N:   Ciphertext (variable)                                  │
│  Byte N-N+15: Authentication tag (16 bytes)                          │
│                                                                       │
├──────────────────────────────────────────────────────────────────────┤
│  Associated Data (AAD) - not encrypted, but authenticated:          │
│  • Device ID (16 bytes)                                              │
│  • Timestamp (8 bytes)                                               │
│  • Message type (2 bytes)                                            │
│                                                                       │
└──────────────────────────────────────────────────────────────────────┘
```

---

### UC-004: Access Control Evaluation

```
┌─────────────────────────────────────────────────────────────────────────┐
│                  USE CASE: ACCESS CONTROL EVALUATION                   │
├─────────────────────────────────────────────────────────────────────────┤
│ ID          │ UC-004                                                    │
│ Title       │ Evaluate Access Request against Policies                 │
│ Actors      │ User/Device, Policy Engine                               │
│ Priority    │ P0 - Critical                                            │
└─────────────────────────────────────────────────────────────────────────┘
```

**Preconditions:**
1. Actor is authenticated
2. Policies are defined
3. Request contains subject, resource, action

**Main Flow:**

```
┌────────────────────────────────────────────────────────────────────────┐
│                    ACCESS CONTROL EVALUATION FLOW                      │
├────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  INPUT:                                                                 │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │ Subject: user_123 (roles: [operator])                           │   │
│  │ Resource: device_456 (type: sensor, tags: {floor: 1})          │   │
│  │ Action: read                                                     │   │
│  │ Context: {time: 14:30, ip: 192.168.1.100}                       │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                              │                                          │
│                              ▼                                          │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │ STEP 1: Find Applicable Policies                                │   │
│  │                                                                  │   │
│  │ Query: policies WHERE                                           │   │
│  │   (subject.roles CONTAINS 'operator' OR subject.users = user_123)│  │
│  │   AND (resource.types CONTAINS 'sensor' OR resource.ids = device_456)
│  │   AND actions CONTAINS 'read'                                   │   │
│  │                                                                  │   │
│  │ Result: [Policy A, Policy B, Policy C]                          │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                              │                                          │
│                              ▼                                          │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │ STEP 2: Check Conditions                                        │   │
│  │                                                                  │   │
│  │ Policy A: effect=allow, conditions={time: 09:00-18:00} → MATCH  │   │
│  │ Policy B: effect=deny, conditions={ip: 10.0.0.0/8} → NO MATCH   │   │
│  │ Policy C: effect=allow, conditions=none → MATCH                 │   │
│  │                                                                  │   │
│  │ Applicable: [Policy A, Policy C]                                │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                              │                                          │
│                              ▼                                          │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │ STEP 3: Check Hierarchy Inheritance                             │   │
│  │                                                                  │   │
│  │ device_456 → Device Group A → Team X → Department Y → Org Z     │   │
│  │                                                                  │   │
│  │ Inherited policies: [Org Policy, Dept Policy]                   │   │
│  │ All applicable: [Policy A, Policy C, Org Policy, Dept Policy]   │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                              │                                          │
│                              ▼                                          │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │ STEP 4: Resolve Conflicts                                       │   │
│  │                                                                  │   │
│  │ Priority order:                                                 │   │
│  │ 1. Explicit DENY → always wins                                  │   │
│  │ 2. More specific → wins over general                            │   │
│  │ 3. Higher priority number → wins                                │   │
│  │                                                                  │   │
│  │ No DENY found. Policy A (priority: 100) selected.               │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                              │                                          │
│                              ▼                                          │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │ STEP 5: Return Decision                                         │   │
│  │                                                                  │   │
│  │ Decision: ALLOW                                                 │   │
│  │ Reason: Policy A matched                                        │   │
│  │ Audit: Logged to audit_logs table                               │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
│  OUTPUT:                                                                │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │ {                                                                │   │
│  │   "decision": "ALLOW",                                          │   │
│  │   "policy_id": "policy_A",                                      │   │
│  │   "evaluation_time_ms": 3,                                      │   │
│  │   "audit_id": "audit_789"                                       │   │
│  │ }                                                                │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 5. User Journey Maps

### 5.1 New Device Onboarding Journey

```
┌─────────────────────────────────────────────────────────────────────────┐
│            USER JOURNEY: NEW DEVICE ONBOARDING                          │
│            Actor: Organization Administrator                            │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│ PHASE 1: PREPARATION                                                    │
│ ──────────────────────────────────────────────────────────────────────  │
│                                                                          │
│ ┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐        │
│ │ Unbox    │────>│ Connect  │────>│ Access   │────>│ Login    │        │
│ │ Device   │     │ to WiFi  │     │ Dashboard│     │          │        │
│ └──────────┘     └──────────┘     └──────────┘     └──────────┘        │
│                                                                          │
│ Emotion:  😐         😐              😊              😊                 │
│ Touchpoint: Physical  Device        Browser         Web App            │
│                                                                          │
│ ──────────────────────────────────────────────────────────────────────  │
│ PHASE 2: REGISTRATION                                                   │
│ ──────────────────────────────────────────────────────────────────────  │
│                                                                          │
│ ┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐        │
│ │ Navigate │────>│ Fill     │────>│ Wait for │────>│ Get      │        │
│ │ to Add   │     │ Form     │     │ Blockchain│    │ Token    │        │
│ │ Device   │     │          │     │          │     │          │        │
│ └──────────┘     └──────────┘     └──────────┘     └──────────┘        │
│                                                                          │
│ Emotion:  😊         😐              😐⏳            😊                 │
│ Pain Point:          Form could     30s wait        —                   │
│                      be simpler     feels long                          │
│                                                                          │
│ ──────────────────────────────────────────────────────────────────────  │
│ PHASE 3: ACTIVATION                                                     │
│ ──────────────────────────────────────────────────────────────────────  │
│                                                                          │
│ ┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐        │
│ │ Open     │────>│ Scan QR  │────>│ Confirm  │────>│ Device   │        │
│ │ Mobile   │     │ on Device│     │ Pairing  │     │ Active!  │        │
│ │ App      │     │          │     │          │     │          │        │
│ └──────────┘     └──────────┘     └──────────┘     └──────────┘        │
│                                                                          │
│ Emotion:  😊         😊              😊              😄🎉               │
│ Delight:  —          Instant        One-tap         Success             │
│                      recognition    confirm         animation           │
│                                                                          │
│ ──────────────────────────────────────────────────────────────────────  │
│ PHASE 4: VERIFICATION                                                   │
│ ──────────────────────────────────────────────────────────────────────  │
│                                                                          │
│ ┌──────────┐     ┌──────────┐     ┌──────────┐                          │
│ │ Check    │────>│ View     │────>│ Done!    │                          │
│ │ Dashboard│     │ Live Data│     │          │                          │
│ │          │     │          │     │          │                          │
│ └──────────┘     └──────────┘     └──────────┘                          │
│                                                                          │
│ Emotion:  😊         😄              😄                                 │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘

TOTAL TIME: ~5 minutes
SATISFACTION SCORE TARGET: 4.5/5
```

---

### 5.2 Security Incident Response Journey

```
┌─────────────────────────────────────────────────────────────────────────┐
│            USER JOURNEY: SECURITY INCIDENT RESPONSE                     │
│            Actor: Security Officer                                       │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│ PHASE 1: DETECTION                                                      │
│ ──────────────────────────────────────────────────────────────────────  │
│                                                                          │
│ ┌──────────┐     ┌──────────┐     ┌──────────┐                          │
│ │ Receive  │────>│ Open     │────>│ View     │                          │
│ │ Alert    │     │ Dashboard│     │ Alert    │                          │
│ │ (Email)  │     │          │     │ Details  │                          │
│ └──────────┘     └──────────┘     └──────────┘                          │
│                                                                          │
│ Emotion:  😰         😐              😟                                 │
│ Critical: Alert must  <10 sec to   Clear info                           │
│           be instant  investigate  about threat                         │
│                                                                          │
│ ──────────────────────────────────────────────────────────────────────  │
│ PHASE 2: INVESTIGATION                                                  │
│ ──────────────────────────────────────────────────────────────────────  │
│                                                                          │
│ ┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐        │
│ │ Check    │────>│ Review   │────>│ Correlate│────>│ Identify │        │
│ │ Device   │     │ Auth     │     │ Events   │     │ Root     │        │
│ │ History  │     │ Logs     │     │          │     │ Cause    │        │
│ └──────────┘     └──────────┘     └──────────┘     └──────────┘        │
│                                                                          │
│ Emotion:  😐         😐              😐              😊                 │
│ Need:     Timeline    Filterable    Visual          AI-assisted         │
│           view        logs          correlation     analysis            │
│                                                                          │
│ ──────────────────────────────────────────────────────────────────────  │
│ PHASE 3: RESPONSE                                                       │
│ ──────────────────────────────────────────────────────────────────────  │
│                                                                          │
│ ┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐        │
│ │ Isolate  │────>│ Revoke   │────>│ Block    │────>│ Document │        │
│ │ Device   │     │ Sessions │     │ IP       │     │ Incident │        │
│ │          │     │          │     │          │     │          │        │
│ └──────────┘     └──────────┘     └──────────┘     └──────────┘        │
│                                                                          │
│ Emotion:  😤         😤              😤              😐                 │
│ Critical: One-click   Immediate     Easy IP        Template            │
│           isolate     revocation    blocking       available           │
│                                                                          │
│ ──────────────────────────────────────────────────────────────────────  │
│ PHASE 4: RECOVERY                                                       │
│ ──────────────────────────────────────────────────────────────────────  │
│                                                                          │
│ ┌──────────┐     ┌──────────┐     ┌──────────┐                          │
│ │ Verify   │────>│ Restore  │────>│ Post-    │                          │
│ │ Secure   │     │ Service  │     │ Mortem   │                          │
│ │          │     │          │     │ Report   │                          │
│ └──────────┘     └──────────┘     └──────────┘                          │
│                                                                          │
│ Emotion:  😐         😊              😊                                 │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘

CRITICAL SUCCESS FACTORS:
• Time to detect: < 1 minute
• Time to respond: < 5 minutes  
• Time to recover: < 30 minutes
```

---

## 6. Edge Cases và Exception Flows

### 6.1 Device Offline During Key Rotation

```
SCENARIO: Device loses connection during session key rotation

TRIGGER: Network failure during KEY_ROTATION message delivery

BEHAVIOR:
1. Edge Server sends KEY_ROTATION to device
2. Device disconnects before receiving
3. Edge Server marks rotation as "pending"
4. Old key remains valid (extended grace period)
5. When device reconnects:
   a. If within grace period → send rotation again
   b. If grace period expired → require re-authentication
6. Log event for monitoring

MITIGATION:
• Grace period: 10 minutes (extended from 5)
• Retry rotation on reconnect
• Alert if rotation fails 3 times
```

---

### 6.2 Duplicate Authentication Requests

```
SCENARIO: Device sends multiple AUTH_REQUEST before receiving response

TRIGGER: Network latency or device bug

BEHAVIOR:
1. First request: Generate challenge, store in cache
2. Subsequent requests within 30s: Return same challenge
3. After 30s: Invalidate old challenge, generate new
4. Rate limit: Max 10 requests per minute per device

PROTECTION:
• Nonce cache with TTL
• Idempotency key based on device_id
• Rate limiting per device
```

---

### 6.3 Blockchain Confirmation Delay

```
SCENARIO: Blockchain transaction takes longer than expected

TRIGGER: Network congestion, low fees

BEHAVIOR:
1. Transaction submitted
2. After 60s without confirmation:
   a. Check transaction status
   b. If pending: wait more (up to 5 min)
   c. If dropped: resubmit with higher fee
3. After 5 min: mark as failed, notify admin
4. Device registration status: "pending_blockchain"
5. Device can be activated once confirmed

MITIGATION:
• Use appropriate fee estimation
• Implement transaction replacement (RBF)
• Queue for background retry
• Admin notification
```

---

### 6.4 Session Hijacking Attempt

```
SCENARIO: Attacker attempts to use stolen session key

TRIGGER: Same session key used from different IP

BEHAVIOR:
1. Detection: Request from IP different from session creation
2. Risk scoring:
   - Same subnet: Low risk → allow with logging
   - Same country: Medium risk → require re-auth for sensitive ops
   - Different country: High risk → invalidate session, alert
3. Mitigation:
   a. Log security event
   b. Notify device owner
   c. Optional: Force session key rotation

CONFIGURATION:
• session_ip_binding: strict | relaxed | off
• alert_threshold: ip_change | country_change
• auto_revoke: true | false
```

---

### 6.5 Policy Conflict Resolution

```
SCENARIO: Multiple policies with conflicting effects

EXAMPLE:
• Policy A: ALLOW operator to READ all sensors (priority: 100)
• Policy B: DENY all access to sensor-001 (priority: 50)

RESOLUTION RULES:
1. Explicit DENY always wins (regardless of priority)
2. → Decision: DENY (Policy B wins)

EXAMPLE 2:
• Policy C: ALLOW operator to READ sensors on floor-1 (priority: 100)
• Policy D: ALLOW operator to READ all sensors (priority: 50)

RESOLUTION RULES:
1. Both ALLOW, no conflict
2. More specific (Policy C) takes precedence for floor-1
3. → Decision: ALLOW (either policy)

LOGGING:
• All conflicts logged with resolution reason
• Dashboard shows policy overlap warnings
```

---

## 7. Acceptance Criteria Matrix

### 7.1 Epic: Device Lifecycle Management

| User Story | Acceptance Criteria | Test Method |
|------------|---------------------|-------------|
| US-DLM-001 | ✓ Device created in DB | Unit test |
| | ✓ Blockchain tx confirmed | Integration test |
| | ✓ Token generated | Unit test |
| | ✓ Audit logged | Unit test |
| US-DLM-002 | ✓ QR scanned successfully | E2E test |
| | ✓ Signature verified | Unit test |
| | ✓ Status updated | Integration test |
| US-DLM-003 | ✓ Real-time update <5s | E2E test |
| | ✓ Filter works correctly | Unit test |
| | ✓ Pagination works | Unit test |
| US-DLM-004 | ✓ Sessions revoked | Integration test |
| | ✓ Status updated | Unit test |
| | ✓ Cannot auth after | Integration test |

### 7.2 Epic: Authentication

| User Story | Acceptance Criteria | Test Method |
|------------|---------------------|-------------|
| US-AUTH-001 | ✓ Challenge generated | Unit test |
| | ✓ Signature verified | Unit test |
| | ✓ Session key issued | Integration test |
| | ✓ Replay prevented | Security test |
| US-AUTH-002 | ✓ TOTP validated | Unit test |
| | ✓ Backup codes work | Unit test |
| | ✓ Session created | Integration test |
| US-AUTH-004 | ✓ New key issued before expiry | Integration test |
| | ✓ Grace period works | Integration test |
| | ✓ No message loss | E2E test |

### 7.3 Epic: Access Control

| User Story | Acceptance Criteria | Test Method |
|------------|---------------------|-------------|
| US-AC-001 | ✓ Policy saved correctly | Unit test |
| | ✓ Validation works | Unit test |
| | ✓ UI preview accurate | E2E test |
| US-AC-002 | ✓ Dry run returns correct result | Unit test |
| | ✓ Shows matching rules | Unit test |
| | ✓ Detects conflicts | Unit test |
| US-AC-003 | ✓ Child inherits parent | Integration test |
| | ✓ Override works | Integration test |
| | ✓ Deny propagates | Integration test |

---

## 8. Phụ lục

### 8.1 Tracing: User Stories to Requirements

| User Story | Business Req | Functional Req |
|------------|--------------|----------------|
| US-DLM-001 | BR-001 | FR-DIM-001 |
| US-DLM-002 | BR-001 | FR-DIM-002 |
| US-AUTH-001 | BR-001 | FR-AUTH-001 |
| US-AUTH-004 | BR-002 | FR-AUTH-002 |
| US-AC-001 | BR-003 | FR-AC-001 |
| US-MON-001 | BR-004 | FR-UI-001 |

### 8.2 Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 0.1 | 2024-01-20 | Product Team | Initial draft |
| 0.2 | 2024-01-21 | Dev Team | Technical review |
| 1.0 | 2024-01-22 | All | Final approval |

---

*Tài liệu này được kiểm soát phiên bản. Mọi thay đổi cần được review và approve.*
