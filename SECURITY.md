# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Reporting a Vulnerability

Chúng tôi coi trọng bảo mật của dự án. Nếu bạn phát hiện lỗ hổng bảo mật, vui lòng báo cáo theo quy trình sau:

### 1. Không công khai

**KHÔNG** tạo public GitHub issue cho lỗ hổng bảo mật.

### 2. Liên hệ trực tiếp

Gửi email tới: **security@iot-verify-edge.io**

Bao gồm:
- Mô tả chi tiết lỗ hổng
- Steps to reproduce
- Potential impact
- Suggested fix (nếu có)

### 3. Thời gian phản hồi

- **24 giờ**: Xác nhận đã nhận báo cáo
- **72 giờ**: Đánh giá sơ bộ
- **7 ngày**: Kế hoạch khắc phục
- **30 ngày**: Bản vá được phát hành

### 4. Disclosure Policy

- Chúng tôi sẽ credit bạn trong release notes (nếu bạn đồng ý)
- Không tiết lộ công khai trước khi bản vá được phát hành
- Coordinated disclosure với thời gian hợp lý

## Security Best Practices

### For Deployment

1. **Thay đổi tất cả default passwords**
2. **Sử dụng strong JWT secrets** (min 32 characters)
3. **Enable HTTPS/TLS** trong production
4. **Configure firewall rules**
5. **Regular security updates**

### For Development

1. **Không commit secrets** vào repository
2. **Sử dụng .env files** cho sensitive data
3. **Review dependencies** cho vulnerabilities
4. **Enable security linting**

## Known Security Features

### Encryption
- ChaCha20-Poly1305 AEAD cipher
- 256-bit keys
- Unique nonces per message

### Authentication
- Ed25519 digital signatures
- JWT with short expiration
- Refresh token rotation

### Access Control
- Role-based access control
- Policy-based authorization
- Audit logging

### Blockchain
- Tamper-proof identity registry
- On-chain session key verification
- Decentralized trust

## Security Audits

| Date | Auditor | Scope | Report |
|------|---------|-------|--------|
| TBD | TBD | Full system | TBD |

## Bug Bounty

Hiện tại chúng tôi chưa có chương trình bug bounty chính thức. Tuy nhiên, chúng tôi sẽ ghi nhận công khai những người báo cáo lỗ hổng bảo mật hợp lệ.

## Contact

- **Email**: security@iot-verify-edge.io
- **PGP Key**: [Link to PGP key]

---

Cảm ơn bạn đã giúp bảo vệ IoT Verify Edge an toàn! 🔐
