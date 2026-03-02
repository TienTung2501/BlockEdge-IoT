# Business Requirements Document (BRD)

## IoT Verify Edge - Hệ thống Xác thực và Ủy quyền Bảo mật cho IoT

| Thông tin tài liệu | |
|-------------------|---|
| **Phiên bản** | 1.0.0 |
| **Ngày tạo** | 2024-01-15 |
| **Cập nhật lần cuối** | 2024-02-05 |
| **Trạng thái** | Approved |
| **Phân loại** | Internal |

---

## Mục lục

1. [Giới thiệu](#1-giới-thiệu)
2. [Bối cảnh kinh doanh](#2-bối-cảnh-kinh-doanh)
3. [Mục tiêu kinh doanh](#3-mục-tiêu-kinh-doanh)
4. [Phạm vi dự án](#4-phạm-vi-dự-án)
5. [Stakeholders](#5-stakeholders)
6. [Vấn đề cần giải quyết](#6-vấn-đề-cần-giải-quyết)
7. [Giải pháp đề xuất](#7-giải-pháp-đề-xuất)
8. [Giá trị mang lại](#8-giá-trị-mang-lại)
9. [Chỉ số thành công (KPIs)](#9-chỉ-số-thành-công-kpis)
10. [Ràng buộc và giả định](#10-ràng-buộc-và-giả-định)
11. [Rủi ro kinh doanh](#11-rủi-ro-kinh-doanh)
12. [Phụ lục](#12-phụ-lục)

---

## 1. Giới thiệu

### 1.1 Mục đích tài liệu

Tài liệu này định nghĩa các yêu cầu kinh doanh cho dự án **IoT Verify Edge** - một hệ thống xác thực và ủy quyền bảo mật dành cho các thiết bị IoT (Internet of Things). Tài liệu đóng vai trò là kim chỉ nam để:

- Định hướng thiết kế và phát triển hệ thống
- Làm cơ sở đánh giá thành công của dự án
- Tạo sự đồng thuận giữa các bên liên quan

### 1.2 Đối tượng sử dụng

| Đối tượng | Mục đích sử dụng |
|-----------|------------------|
| Ban lãnh đạo | Phê duyệt và giám sát tiến độ dự án |
| Product Manager | Định hướng phát triển sản phẩm |
| Solution Architect | Thiết kế kiến trúc hệ thống |
| Development Team | Hiểu bối cảnh và yêu cầu nghiệp vụ |
| QA Team | Xây dựng test cases phù hợp |
| Security Team | Đánh giá và kiểm tra bảo mật |

### 1.3 Thuật ngữ và định nghĩa

| Thuật ngữ | Định nghĩa |
|-----------|------------|
| **IoT** | Internet of Things - Mạng lưới các thiết bị vật lý được kết nối Internet |
| **Edge Server** | Máy chủ biên, xử lý dữ liệu gần nguồn phát sinh thay vì cloud |
| **ChaCha20-Poly1305** | Thuật toán mã hóa đối xứng nhẹ, phù hợp cho thiết bị tài nguyên hạn chế |
| **HoBAC** | Hierarchy of Block-based Access Control - Mô hình kiểm soát truy cập phân cấp |
| **Session Key** | Khóa phiên tạm thời dùng cho một phiên giao tiếp |
| **Ed25519** | Thuật toán chữ ký số dựa trên đường cong elliptic |
| **Cardano** | Blockchain thế hệ thứ 3 hỗ trợ smart contracts |
| **AEAD** | Authenticated Encryption with Associated Data |

---

## 2. Bối cảnh kinh doanh

### 2.1 Tình hình thị trường IoT

Thị trường IoT đang tăng trưởng nhanh chóng với các số liệu đáng chú ý:

| Chỉ số | Giá trị | Nguồn |
|--------|---------|-------|
| Số thiết bị IoT toàn cầu (2024) | 15.14 tỷ thiết bị | Statista |
| Dự báo 2030 | 29.42 tỷ thiết bị | Statista |
| Giá trị thị trường IoT (2024) | $1.1 nghìn tỷ USD | Fortune Business Insights |
| CAGR 2024-2032 | 26.1% | Fortune Business Insights |

### 2.2 Thách thức bảo mật IoT hiện tại

Các nghiên cứu và báo cáo an ninh mạng cho thấy:

1. **Thiếu chuẩn bảo mật thống nhất**
   - Mỗi nhà sản xuất có cách tiếp cận bảo mật khác nhau
   - Không có framework xác thực chuẩn cho IoT

2. **Tài nguyên thiết bị hạn chế**
   - RAM: 64KB - 512KB trên nhiều thiết bị
   - CPU: Xử lý yếu, không thể chạy mã hóa nặng
   - Năng lượng: Nhiều thiết bị chạy pin

3. **Quản lý danh tính phức tạp**
   - Hàng triệu thiết bị cần quản lý
   - Không có cơ chế xác minh danh tính tin cậy
   - Dễ bị giả mạo thiết bị

4. **Tấn công ngày càng tinh vi**
   - 70% thiết bị IoT có lỗ hổng bảo mật (HP Security Research)
   - Tấn công Man-in-the-Middle phổ biến
   - Botnet IoT (Mirai, Mozi) gây thiệt hại lớn

### 2.3 Xu hướng công nghệ

| Xu hướng | Mô tả | Cơ hội |
|----------|-------|--------|
| **Edge Computing** | Xử lý tại biên thay vì cloud | Giảm latency, tăng privacy |
| **Blockchain** | Danh tính phi tập trung | Xác thực không thể giả mạo |
| **Zero Trust** | Không tin tưởng mặc định | Xác thực mọi request |
| **Lightweight Crypto** | Mã hóa nhẹ | Phù hợp thiết bị IoT |

---

## 3. Mục tiêu kinh doanh

### 3.1 Tầm nhìn (Vision)

> *"Trở thành nền tảng bảo mật IoT hàng đầu, cung cấp giải pháp xác thực và ủy quyền toàn diện, có khả năng mở rộng, phù hợp với mọi quy mô hệ sinh thái IoT."*

### 3.2 Sứ mệnh (Mission)

Xây dựng một framework bảo mật:
- **Nhẹ**: Chạy được trên thiết bị tài nguyên hạn chế
- **An toàn**: Mã hóa end-to-end, không thể giả mạo
- **Phi tập trung**: Danh tính lưu trên blockchain
- **Dễ triển khai**: Tích hợp đơn giản với hệ thống hiện có

### 3.3 Mục tiêu cụ thể

#### 3.3.1 Mục tiêu ngắn hạn (6 tháng)

| # | Mục tiêu | Chỉ số đo lường | Target |
|---|----------|-----------------|--------|
| 1 | Phát triển MVP hoàn chỉnh | Số tính năng core | 100% |
| 2 | Hỗ trợ các thiết bị phổ biến | Số platform | ESP32, ESP8266, RPi |
| 3 | Triển khai testnet | Số transaction thành công | >95% |
| 4 | Documentation đầy đủ | Độ phủ tài liệu | 100% |

#### 3.3.2 Mục tiêu trung hạn (12 tháng)

| # | Mục tiêu | Chỉ số đo lường | Target |
|---|----------|-----------------|--------|
| 1 | Pilot với 3-5 doanh nghiệp | Số đối tác pilot | 5 |
| 2 | Hỗ trợ 10,000 thiết bị đồng thời | Concurrent connections | 10,000 |
| 3 | Security audit bởi bên thứ 3 | Số lỗ hổng critical | 0 |
| 4 | Open source community | GitHub stars | 1,000 |

#### 3.3.3 Mục tiêu dài hạn (24 tháng)

| # | Mục tiêu | Chỉ số đo lường | Target |
|---|----------|-----------------|--------|
| 1 | Trở thành chuẩn công nghiệp | Số adoption | 50 doanh nghiệp |
| 2 | Hỗ trợ 1 triệu thiết bị | Total devices | 1,000,000 |
| 3 | Mainnet Cardano production | Uptime | 99.9% |
| 4 | Enterprise support program | Revenue | Positive |

---

## 4. Phạm vi dự án

### 4.1 Trong phạm vi (In Scope)

#### 4.1.1 Hệ thống Core

| Thành phần | Mô tả | Ưu tiên |
|------------|-------|---------|
| **Identity Registry** | Đăng ký và quản lý danh tính thiết bị trên blockchain | P0 |
| **Session Key Management** | Tạo, phân phối, xoay vòng session key | P0 |
| **HoBAC Engine** | Kiểm soát truy cập phân cấp | P0 |
| **Encryption Module** | ChaCha20-Poly1305 cho device | P0 |
| **Edge Server** | Gateway xử lý tại biên | P0 |

#### 4.1.2 Ứng dụng quản lý

| Thành phần | Mô tả | Ưu tiên |
|------------|-------|---------|
| **Backend API** | REST API quản lý hệ thống | P0 |
| **Web Dashboard** | Giao diện quản trị web | P1 |
| **Mobile App** | Ứng dụng iOS/Android | P1 |

#### 4.1.3 Firmware IoT

| Platform | Ngôn ngữ | Ưu tiên |
|----------|----------|---------|
| ESP32 | C/C++ | P0 |
| ESP8266 | C/C++ | P0 |
| Raspberry Pi | Python | P1 |
| Arduino | C++ | P2 |

#### 4.1.4 Smart Contracts

| Contract | Mục đích | Ưu tiên |
|----------|----------|---------|
| Identity Registry | Lưu trữ danh tính thiết bị | P0 |
| Session Key Registry | Lưu trữ session key metadata | P0 |
| HoBAC Controller | Quản lý chính sách truy cập | P1 |

### 4.2 Ngoài phạm vi (Out of Scope)

| Hạng mục | Lý do loại trừ |
|----------|----------------|
| Phần cứng IoT | Không sản xuất thiết bị vật lý |
| Payment processing | Không xử lý thanh toán |
| AI/ML analytics | Tập trung vào security core |
| Legacy protocol (Zigbee, Z-Wave) | Phase 2 |
| Mainnet Cardano (Phase 1) | Bắt đầu với testnet |

### 4.3 Giới hạn phạm vi

```
┌─────────────────────────────────────────────────────────────────┐
│                     PHẠM VI DỰ ÁN                              │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │                    IN SCOPE                               │ │
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────┐  │ │
│  │  │ Xác thực    │ │ Ủy quyền    │ │ Mã hóa giao tiếp    │  │ │
│  │  │ thiết bị    │ │ (HoBAC)     │ │ (ChaCha20)          │  │ │
│  │  └─────────────┘ └─────────────┘ └─────────────────────┘  │ │
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────┐  │ │
│  │  │ Edge Server │ │ Backend API │ │ Dashboard & App     │  │ │
│  │  └─────────────┘ └─────────────┘ └─────────────────────┘  │ │
│  └───────────────────────────────────────────────────────────┘ │
│                                                                 │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │                    OUT OF SCOPE                           │ │
│  │  • Hardware manufacturing  • Payment processing           │ │
│  │  • AI/ML analytics         • Legacy protocols             │ │
│  └───────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

---

## 5. Stakeholders

### 5.1 Stakeholder Matrix

| Stakeholder | Vai trò | Quan tâm chính | Mức độ ảnh hưởng |
|-------------|---------|----------------|------------------|
| **Product Owner** | Chủ sở hữu sản phẩm | ROI, timeline, features | Cao |
| **CTO** | Quyết định công nghệ | Kiến trúc, scalability | Cao |
| **CISO** | Bảo mật thông tin | Security, compliance | Cao |
| **Dev Team Lead** | Quản lý phát triển | Technical feasibility | Trung bình |
| **DevOps Lead** | Vận hành hệ thống | Deployment, monitoring | Trung bình |
| **End Users** | Sử dụng hệ thống | Usability, reliability | Trung bình |
| **Enterprise Clients** | Khách hàng doanh nghiệp | SLA, support, pricing | Cao |

### 5.2 RACI Matrix

| Hoạt động | Product Owner | CTO | Dev Lead | Security | DevOps |
|-----------|:-------------:|:---:|:--------:|:--------:|:------:|
| Định nghĩa yêu cầu | A | C | R | C | I |
| Thiết kế kiến trúc | C | A | R | C | C |
| Phát triển | I | C | A/R | C | I |
| Security review | C | C | I | A/R | I |
| Deployment | I | C | C | C | A/R |
| Monitoring | I | I | C | C | A/R |

*R = Responsible, A = Accountable, C = Consulted, I = Informed*

### 5.3 Personas

#### Persona 1: System Administrator

```
┌─────────────────────────────────────────────────────────────────┐
│ 👤 Nguyễn Văn An - System Administrator                        │
├─────────────────────────────────────────────────────────────────┤
│ Tuổi: 32 | Kinh nghiệm: 8 năm | Công ty: Smart Factory Corp   │
├─────────────────────────────────────────────────────────────────┤
│ MỤC TIÊU:                                                       │
│ • Quản lý 500+ thiết bị IoT trong nhà máy                      │
│ • Đảm bảo bảo mật và uptime 99.9%                              │
│ • Giảm thời gian troubleshooting                               │
├─────────────────────────────────────────────────────────────────┤
│ PAIN POINTS:                                                    │
│ • Không có cách xác thực thiết bị tin cậy                      │
│ • Khó phát hiện thiết bị giả mạo                               │
│ • Quản lý quyền truy cập phức tạp                              │
├─────────────────────────────────────────────────────────────────┤
│ KỲ VỌNG TỪ HỆ THỐNG:                                           │
│ • Dashboard trực quan để giám sát                               │
│ • Alert real-time khi có bất thường                            │
│ • API để tích hợp với hệ thống hiện có                         │
└─────────────────────────────────────────────────────────────────┘
```

#### Persona 2: IoT Developer

```
┌─────────────────────────────────────────────────────────────────┐
│ 👤 Trần Thị Bình - IoT Developer                               │
├─────────────────────────────────────────────────────────────────┤
│ Tuổi: 28 | Kinh nghiệm: 5 năm | Công ty: AgriTech Startup     │
├─────────────────────────────────────────────────────────────────┤
│ MỤC TIÊU:                                                       │
│ • Phát triển firmware cho sensor nông nghiệp                   │
│ • Tích hợp bảo mật mà không tốn nhiều tài nguyên              │
│ • Deploy nhanh, iterate nhanh                                  │
├─────────────────────────────────────────────────────────────────┤
│ PAIN POINTS:                                                    │
│ • Library mã hóa hiện có quá nặng cho ESP8266                  │
│ • Thiếu tài liệu và ví dụ code                                 │
│ • Key management phức tạp                                       │
├─────────────────────────────────────────────────────────────────┤
│ KỲ VỌNG TỪ HỆ THỐNG:                                           │
│ • SDK đơn giản, dễ tích hợp                                    │
│ • Tài liệu đầy đủ, sample code sẵn                             │
│ • Hỗ trợ OTA update                                            │
└─────────────────────────────────────────────────────────────────┘
```

#### Persona 3: Security Officer

```
┌─────────────────────────────────────────────────────────────────┐
│ 👤 Lê Minh Cường - Chief Information Security Officer          │
├─────────────────────────────────────────────────────────────────┤
│ Tuổi: 42 | Kinh nghiệm: 18 năm | Công ty: HealthTech Inc      │
├─────────────────────────────────────────────────────────────────┤
│ MỤC TIÊU:                                                       │
│ • Đảm bảo compliance HIPAA cho thiết bị y tế                   │
│ • Zero security incidents                                       │
│ • Audit trail đầy đủ                                           │
├─────────────────────────────────────────────────────────────────┤
│ PAIN POINTS:                                                    │
│ • Không có visibility vào device security                      │
│ • Khó chứng minh compliance                                    │
│ • Thiếu công cụ audit                                          │
├─────────────────────────────────────────────────────────────────┤
│ KỲ VỌNG TỪ HỆ THỐNG:                                           │
│ • Mã hóa end-to-end có chứng nhận                              │
│ • Audit log immutable trên blockchain                          │
│ • Báo cáo compliance tự động                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 6. Vấn đề cần giải quyết

### 6.1 Problem Statement

> *"Các hệ sinh thái IoT hiện tại thiếu một giải pháp xác thực và ủy quyền thống nhất, nhẹ, an toàn, và có khả năng mở rộng. Điều này dẫn đến rủi ro bảo mật cao, khó quản lý danh tính thiết bị, và chi phí vận hành lớn."*

### 6.2 Chi tiết vấn đề

#### 6.2.1 Vấn đề 1: Xác thực thiết bị không tin cậy

| Khía cạnh | Chi tiết |
|-----------|----------|
| **Mô tả** | Thiết bị IoT dễ bị giả mạo do thiếu cơ chế xác thực mạnh |
| **Nguyên nhân** | Sử dụng static credentials, không có PKI |
| **Hậu quả** | Tấn công impersonation, data breach, botnet |
| **Tần suất** | 32% các cuộc tấn công IoT liên quan đến giả mạo thiết bị |
| **Chi phí** | Trung bình $3.86 triệu mỗi data breach (IBM 2023) |

#### 6.2.2 Vấn đề 2: Mã hóa không phù hợp

| Khía cạnh | Chi tiết |
|-----------|----------|
| **Mô tả** | Các thuật toán mã hóa tiêu chuẩn (AES-GCM, RSA) quá nặng cho nhiều thiết bị IoT |
| **Nguyên nhân** | Thiết bị có RAM < 100KB, CPU yếu |
| **Hậu quả** | Không thể mã hóa, hoặc giảm hiệu năng nghiêm trọng |
| **Ảnh hưởng** | ~40% thiết bị IoT không mã hóa traffic |

#### 6.2.3 Vấn đề 3: Kiểm soát truy cập phân mảnh

| Khía cạnh | Chi tiết |
|-----------|----------|
| **Mô tả** | Mỗi nhà sản xuất có hệ thống ACL riêng, không tương thích |
| **Nguyên nhân** | Thiếu chuẩn chung, legacy systems |
| **Hậu quả** | Khó quản lý quyền, dễ sai sót, khó audit |
| **Chi phí** | +30% overhead quản trị |

#### 6.2.4 Vấn đề 4: Quản lý khóa phức tạp

| Khía cạnh | Chi tiết |
|-----------|----------|
| **Mô tả** | Không có quy trình chuẩn để phân phối, xoay vòng, thu hồi khóa |
| **Nguyên nhân** | Thiếu infrastructure, thiếu automation |
| **Hậu quả** | Key compromise, khóa không được rotate, khó revoke |
| **Rủi ro** | Nếu 1 key bị lộ, toàn bộ hệ thống có thể bị compromise |

### 6.3 Root Cause Analysis

```
                            ┌──────────────────────┐
                            │   BẢO MẬT IOT YẾU   │
                            └──────────┬───────────┘
                                       │
           ┌───────────────────────────┼───────────────────────────┐
           │                           │                           │
           ▼                           ▼                           ▼
┌──────────────────────┐   ┌──────────────────────┐   ┌──────────────────────┐
│ Thiếu xác thực mạnh  │   │ Mã hóa không phù hợp │   │ Quản lý danh tính    │
│                      │   │                      │   │ phức tạp             │
└──────────┬───────────┘   └──────────┬───────────┘   └──────────┬───────────┘
           │                           │                           │
     ┌─────┴─────┐               ┌─────┴─────┐               ┌─────┴─────┐
     │           │               │           │               │           │
     ▼           ▼               ▼           ▼               ▼           ▼
┌─────────┐ ┌─────────┐   ┌─────────┐ ┌─────────┐   ┌─────────┐ ┌─────────┐
│ Static  │ │ Không   │   │ Thuật   │ │ RAM/CPU │   │ Tập     │ │ Không   │
│ creds   │ │ có PKI  │   │ toán    │ │ hạn chế │   │ trung   │ │ chuẩn   │
│         │ │         │   │ nặng    │ │         │   │ hóa     │ │ chung   │
└─────────┘ └─────────┘   └─────────┘ └─────────┘   └─────────┘ └─────────┘
```

---

## 7. Giải pháp đề xuất

### 7.1 Tổng quan giải pháp

**IoT Verify Edge** là một framework bảo mật toàn diện giải quyết các vấn đề trên thông qua:

| Thành phần | Giải quyết vấn đề | Công nghệ |
|------------|-------------------|-----------|
| **Identity Registry** | Xác thực thiết bị không tin cậy | Cardano Blockchain + Ed25519 |
| **ChaCha20-Poly1305** | Mã hóa không phù hợp | AEAD cipher nhẹ |
| **HoBAC** | Kiểm soát truy cập phân mảnh | Policy-based AC + Blockchain |
| **Session Key Manager** | Quản lý khóa phức tạp | Auto rotation + Secure distribution |
| **Edge Server** | Latency và privacy | Processing tại biên |

### 7.2 Kiến trúc giải pháp

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           IoT VERIFY EDGE ARCHITECTURE                       │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                        BLOCKCHAIN LAYER                              │    │
│  │  ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────────┐    │    │
│  │  │ Identity        │ │ Session Key     │ │ HoBAC Policy        │    │    │
│  │  │ Registry        │ │ Registry        │ │ Controller          │    │    │
│  │  │ (Aiken)         │ │ (Aiken)         │ │ (Aiken)             │    │    │
│  │  └─────────────────┘ └─────────────────┘ └─────────────────────┘    │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                     │                                        │
│                              Blockfrost API                                  │
│                                     ▼                                        │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                        APPLICATION LAYER                             │    │
│  │                                                                      │    │
│  │  ┌─────────────────────────────────────────────────────────────┐    │    │
│  │  │                    Backend Server (Node.js)                  │    │    │
│  │  │  • REST API          • WebSocket         • Metrics          │    │    │
│  │  │  • Auth Service      • Device Manager    • Policy Engine    │    │    │
│  │  └─────────────────────────────────────────────────────────────┘    │    │
│  │                                                                      │    │
│  │  ┌────────────────────────┐    ┌────────────────────────────────┐   │    │
│  │  │   Web Dashboard        │    │      Mobile App                │   │    │
│  │  │   (React + Vite)       │    │      (React Native)            │   │    │
│  │  └────────────────────────┘    └────────────────────────────────┘   │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                     │                                        │
│                              REST / WebSocket                                │
│                                     ▼                                        │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                          EDGE LAYER                                  │    │
│  │  ┌─────────────────────────────────────────────────────────────┐    │    │
│  │  │                    Edge Server (Rust)                        │    │    │
│  │  │  • ChaCha20-Poly1305    • Session Management                 │    │    │
│  │  │  • Protocol Gateway     • Connection Pool                    │    │    │
│  │  └─────────────────────────────────────────────────────────────┘    │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                     │                                        │
│                         Encrypted Channel (ChaCha20)                         │
│                                     ▼                                        │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                         DEVICE LAYER                                 │    │
│  │  ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────────┐    │    │
│  │  │   ESP32    │ │  ESP8266   │ │Raspberry Pi│ │    Arduino     │    │    │
│  │  │  520KB RAM │ │  80KB RAM  │ │  512MB RAM │ │   32KB RAM     │    │    │
│  │  └────────────┘ └────────────┘ └────────────┘ └────────────────┘    │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 7.3 Công nghệ chọn lựa

| Tầng | Công nghệ | Lý do chọn |
|------|-----------|------------|
| **Blockchain** | Cardano + Aiken | eUTXO model, low fees, smart contracts mạnh |
| **Backend** | Node.js + TypeScript | Ecosystem lớn, async I/O, type safety |
| **Edge Server** | Rust | Memory safety, performance, no GC |
| **Encryption** | ChaCha20-Poly1305 | Nhẹ, nhanh, AEAD, không cần AES-NI |
| **Signature** | Ed25519 | Nhỏ gọn, nhanh, an toàn |
| **Database** | PostgreSQL + Redis | ACID + Caching |
| **Web** | React + Vite + Tailwind | Modern, fast, maintainable |
| **Mobile** | React Native + Expo | Cross-platform, code sharing |

### 7.4 Lợi thế cạnh tranh

| Đặc điểm | IoT Verify Edge | Giải pháp truyền thống |
|----------|-----------------|------------------------|
| Mã hóa | ChaCha20 (nhẹ) | AES-GCM (nặng hơn 3x) |
| Danh tính | Blockchain (immutable) | Database (mutable) |
| Key rotation | Tự động mỗi giờ | Manual hoặc không có |
| Access control | HoBAC (phân cấp) | RBAC (flat) |
| Deployment | Edge + Cloud | Cloud only |
| Open source | Có | Phần lớn proprietary |

---

## 8. Giá trị mang lại

### 8.1 Giá trị cho doanh nghiệp

| Giá trị | Mô tả | Định lượng |
|---------|-------|------------|
| **Giảm rủi ro bảo mật** | Mã hóa E2E, xác thực mạnh | Giảm 80% attack surface |
| **Giảm chi phí vận hành** | Tự động hóa quản lý key, policy | Tiết kiệm 40% thời gian admin |
| **Tăng trust** | Audit trail trên blockchain | 100% traceability |
| **Compliance ready** | Đáp ứng tiêu chuẩn bảo mật | HIPAA, GDPR, ISO 27001 |
| **Time to market** | SDK sẵn sàng, docs đầy đủ | Giảm 60% integration time |

### 8.2 Giá trị cho người dùng cuối

| Persona | Giá trị | Mô tả |
|---------|---------|-------|
| **System Admin** | Quản lý tập trung | Một dashboard cho tất cả thiết bị |
| | Alert real-time | Phát hiện bất thường ngay lập tức |
| | Audit sẵn sàng | Báo cáo compliance tự động |
| **IoT Developer** | SDK đơn giản | Tích hợp trong vài giờ |
| | RAM footprint nhỏ | ~20KB cho full security stack |
| | OTA support | Cập nhật firmware an toàn |
| **Security Officer** | Mã hóa chứng nhận | ChaCha20 được IETF chuẩn hóa |
| | Zero trust | Xác thực mọi request |
| | Immutable logs | Không thể xóa/sửa audit trail |

### 8.3 ROI Analysis

| Khoản mục | Year 1 | Year 2 | Year 3 |
|-----------|--------|--------|--------|
| **Chi phí phát triển** | $500K | $200K | $150K |
| **Chi phí vận hành** | $100K | $120K | $150K |
| **Tổng chi phí** | $600K | $320K | $300K |
| | | | |
| **Doanh thu (licensing)** | $100K | $400K | $800K |
| **Tiết kiệm bảo mật** | $200K | $300K | $400K |
| **Tổng lợi ích** | $300K | $700K | $1.2M |
| | | | |
| **ROI** | -50% | +119% | +300% |
| **Cumulative ROI** | -50% | +22% | +80% |

---

## 9. Chỉ số thành công (KPIs)

### 9.1 Technical KPIs

| KPI | Mục tiêu | Đo lường | Tần suất |
|-----|----------|----------|----------|
| **System Uptime** | 99.9% | Prometheus metrics | Real-time |
| **Authentication Latency** | < 100ms | P95 response time | Real-time |
| **Encryption Throughput** | > 10MB/s | Benchmark | Monthly |
| **Concurrent Connections** | 10,000 | Load testing | Quarterly |
| **Key Rotation Success** | 100% | Success rate | Daily |
| **Security Incidents** | 0 critical | Incident count | Monthly |

### 9.2 Business KPIs

| KPI | Mục tiêu Y1 | Mục tiêu Y2 | Mục tiêu Y3 |
|-----|-------------|-------------|-------------|
| **Pilot Customers** | 5 | 20 | 50 |
| **Total Devices Managed** | 10K | 100K | 1M |
| **Monthly Active Users** | 100 | 1,000 | 5,000 |
| **Customer Satisfaction** | 4.0/5 | 4.3/5 | 4.5/5 |
| **Net Promoter Score** | 30 | 45 | 60 |

### 9.3 Development KPIs

| KPI | Mục tiêu | Đo lường | Tần suất |
|-----|----------|----------|----------|
| **Code Coverage** | > 80% | Unit tests | Per PR |
| **Documentation Coverage** | 100% | API docs | Monthly |
| **Build Success Rate** | > 95% | CI/CD metrics | Daily |
| **Mean Time to Fix** | < 4 hours | Issue tracking | Per incident |
| **Release Frequency** | 2/month | Release notes | Monthly |

---

## 10. Ràng buộc và giả định

### 10.1 Ràng buộc (Constraints)

#### 10.1.1 Ràng buộc kỹ thuật

| Ràng buộc | Mô tả | Ảnh hưởng |
|-----------|-------|-----------|
| **Tài nguyên thiết bị** | RAM tối thiểu 64KB | Giới hạn thuật toán mã hóa |
| **Network latency** | Edge server cần < 50ms đến device | Yêu cầu deployment phân tán |
| **Blockchain throughput** | ~250 TPS trên Cardano | Cần batching cho high-volume |
| **Backward compatibility** | Hỗ trợ firmware cũ | API versioning bắt buộc |

#### 10.1.2 Ràng buộc tài chính

| Ràng buộc | Mô tả | Ảnh hưởng |
|-----------|-------|-----------|
| **Budget Y1** | $600K | Ưu tiên core features |
| **Cloud cost** | < $5K/tháng | Tối ưu infrastructure |
| **Blockchain fees** | < $0.01/transaction | Batching, off-chain computation |

#### 10.1.3 Ràng buộc thời gian

| Milestone | Deadline | Deliverables |
|-----------|----------|--------------|
| MVP | Q2 2024 | Core auth, ESP32/ESP8266 |
| Beta | Q3 2024 | Full features, Web dashboard |
| GA | Q4 2024 | Production ready, Mobile app |

### 10.2 Giả định (Assumptions)

| # | Giả định | Nếu sai | Mitigation |
|---|----------|---------|------------|
| 1 | Cardano testnet ổn định | Delay testing | Multi-chain fallback |
| 2 | ChaCha20 được device hỗ trợ | Performance issues | Hardware acceleration research |
| 3 | Team có đủ expertise Rust | Delay Edge Server | Training hoặc hire |
| 4 | Khách hàng chấp nhận blockchain | Low adoption | Off-chain option |
| 5 | Blockfrost API ổn định | Dependency risk | Self-hosted node backup |

### 10.3 Dependencies

```
┌─────────────────────────────────────────────────────────────────┐
│                        EXTERNAL DEPENDENCIES                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────┐                                           │
│  │ Cardano Network  │ ◄── Blockchain platform                   │
│  └────────┬─────────┘                                           │
│           │                                                      │
│           ▼                                                      │
│  ┌──────────────────┐                                           │
│  │ Blockfrost API   │ ◄── Blockchain access                     │
│  └────────┬─────────┘                                           │
│           │                                                      │
│           ▼                                                      │
│  ┌──────────────────┐    ┌──────────────────┐                   │
│  │ Cloud Provider   │    │ CDN Provider     │                   │
│  │ (AWS/GCP/Azure)  │    │ (CloudFlare)     │                   │
│  └──────────────────┘    └──────────────────┘                   │
│                                                                  │
├─────────────────────────────────────────────────────────────────┤
│                        INTERNAL DEPENDENCIES                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────┐    ┌──────────────────┐                   │
│  │ Development Team │    │ Security Team    │                   │
│  │ (8 engineers)    │    │ (2 specialists)  │                   │
│  └──────────────────┘    └──────────────────┘                   │
│                                                                  │
│  ┌──────────────────┐    ┌──────────────────┐                   │
│  │ DevOps Team      │    │ QA Team          │                   │
│  │ (2 engineers)    │    │ (2 engineers)    │                   │
│  └──────────────────┘    └──────────────────┘                   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 11. Rủi ro kinh doanh

### 11.1 Risk Register

| ID | Rủi ro | Xác suất | Tác động | Score | Mitigation |
|----|--------|----------|----------|-------|------------|
| R1 | Cardano network outage | Thấp | Cao | 6 | Multi-chain, off-chain fallback |
| R2 | Security vulnerability | Trung bình | Rất cao | 12 | Security audit, bug bounty |
| R3 | Low market adoption | Trung bình | Cao | 9 | Marketing, pilot programs |
| R4 | Key personnel leaving | Trung bình | Trung bình | 6 | Documentation, knowledge sharing |
| R5 | Competitor enters market | Cao | Trung bình | 6 | First mover advantage, patents |
| R6 | Blockchain fees increase | Thấp | Trung bình | 4 | Batching, L2 solutions |
| R7 | Regulatory changes | Thấp | Cao | 6 | Compliance monitoring |

### 11.2 Risk Matrix

```
              │ Low (1-3) │ Medium (4-6) │ High (7-9) │ Critical (10+)
──────────────┼───────────┼──────────────┼────────────┼───────────────
Very High (5) │           │              │            │
──────────────┼───────────┼──────────────┼────────────┼───────────────
High (4)      │           │              │ R3         │ R2
──────────────┼───────────┼──────────────┼────────────┼───────────────
Medium (3)    │           │ R4, R5       │            │
──────────────┼───────────┼──────────────┼────────────┼───────────────
Low (2)       │           │ R1, R6, R7   │            │
──────────────┼───────────┼──────────────┼────────────┼───────────────
Very Low (1)  │           │              │            │
```

### 11.3 Contingency Plans

#### R2: Security Vulnerability

```
IF critical vulnerability discovered:
  1. IMMEDIATELY take affected systems offline
  2. Engage security response team
  3. Assess scope and impact
  4. Develop and test patch
  5. Deploy patch with rollback plan
  6. Conduct post-mortem
  7. Update security practices
```

#### R3: Low Market Adoption

```
IF adoption < 50% target after 6 months:
  1. Conduct customer feedback survey
  2. Adjust pricing model
  3. Enhance onboarding experience
  4. Increase marketing efforts
  5. Consider pivot to adjacent market
```

---

## 12. Phụ lục

### 12.1 Tài liệu tham khảo

| # | Tài liệu | Link |
|---|----------|------|
| 1 | Cardano Developer Docs | https://developers.cardano.org |
| 2 | ChaCha20-Poly1305 RFC | RFC 8439 |
| 3 | Ed25519 Specification | RFC 8032 |
| 4 | IoT Security Best Practices | NIST IR 8259 |
| 5 | OWASP IoT Top 10 | https://owasp.org/www-project-internet-of-things |

### 12.2 Glossary

| Term | Definition |
|------|------------|
| AEAD | Authenticated Encryption with Associated Data |
| CoAP | Constrained Application Protocol |
| DID | Decentralized Identifier |
| E2E | End-to-End |
| ECDSA | Elliptic Curve Digital Signature Algorithm |
| eUTXO | Extended Unspent Transaction Output |
| HSM | Hardware Security Module |
| MQTT | Message Queuing Telemetry Transport |
| OTA | Over-the-Air |
| PKI | Public Key Infrastructure |
| SLA | Service Level Agreement |
| TPS | Transactions Per Second |
| UTXO | Unspent Transaction Output |

### 12.3 Lịch sử sửa đổi

| Phiên bản | Ngày | Tác giả | Thay đổi |
|-----------|------|---------|----------|


