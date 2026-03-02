# Contributing to IoT Verify Edge

Cảm ơn bạn đã quan tâm đến việc đóng góp cho dự án! Tài liệu này sẽ hướng dẫn bạn cách tham gia.

## 📋 Code of Conduct

Chúng tôi mong muốn xây dựng một cộng đồng thân thiện và chuyên nghiệp. Vui lòng:

- Tôn trọng tất cả thành viên
- Sử dụng ngôn ngữ lịch sự
- Chấp nhận phản hồi mang tính xây dựng
- Tập trung vào những gì tốt nhất cho cộng đồng

## 🚀 Getting Started

### 1. Fork Repository

```bash
# Fork trên GitHub, sau đó clone
git clone https://github.com/YOUR_USERNAME/iot-verify-edge.git
cd iot-verify-edge
```

### 2. Setup Development Environment

```bash
# Copy environment file
cp .env.example .env

# Install dependencies
npm install

# Start development services
make dev
```

### 3. Create Feature Branch

```bash
git checkout -b feature/your-feature-name
```

## 📝 Coding Standards

### TypeScript/JavaScript

- Sử dụng TypeScript cho tất cả code mới
- Tuân thủ ESLint configuration
- Sử dụng Prettier để format code
- Viết JSDoc cho public APIs

```typescript
/**
 * Authenticates a device using its public key
 * @param deviceId - Unique identifier of the device
 * @param publicKey - Ed25519 public key in hex format
 * @returns Authentication result with session key
 * @throws AuthenticationError if authentication fails
 */
async function authenticateDevice(
  deviceId: string,
  publicKey: string
): Promise<AuthResult> {
  // Implementation
}
```

### Rust

- Tuân thủ Rust formatting (`cargo fmt`)
- Sử dụng Clippy lints (`cargo clippy`)
- Document public items với `///`
- Xử lý errors với `Result<T, E>`

```rust
/// Encrypts data using ChaCha20-Poly1305
///
/// # Arguments
/// * `key` - 256-bit encryption key
/// * `nonce` - 96-bit unique nonce
/// * `plaintext` - Data to encrypt
///
/// # Returns
/// Encrypted data with authentication tag
pub fn encrypt(
    key: &[u8; 32],
    nonce: &[u8; 12],
    plaintext: &[u8],
) -> Result<Vec<u8>, CryptoError> {
    // Implementation
}
```

### React/React Native

- Sử dụng functional components với hooks
- Tách logic vào custom hooks
- Sử dụng TypeScript interfaces cho props
- Tuân thủ Tailwind CSS conventions

```tsx
interface DeviceCardProps {
  device: Device;
  onSelect?: (device: Device) => void;
}

export function DeviceCard({ device, onSelect }: DeviceCardProps) {
  return (
    <div className="p-4 bg-white rounded-lg shadow">
      {/* Content */}
    </div>
  );
}
```

## 🧪 Testing

### Writing Tests

- Viết unit tests cho tất cả functions
- Viết integration tests cho APIs
- Sử dụng meaningful test descriptions

```typescript
describe('AuthService', () => {
  describe('authenticateDevice', () => {
    it('should return session key for valid device', async () => {
      // Arrange
      const device = createMockDevice();
      
      // Act
      const result = await authService.authenticateDevice(device.id, device.publicKey);
      
      // Assert
      expect(result.sessionKey).toBeDefined();
      expect(result.expiresAt).toBeGreaterThan(Date.now());
    });

    it('should throw error for invalid public key', async () => {
      // Test implementation
    });
  });
});
```

### Running Tests

```bash
# All tests
make test

# Backend only
make test-backend

# Edge server only
make test-edge

# With coverage
npm run test:coverage
```

## 📤 Pull Request Process

### 1. Commit Messages

Sử dụng format:

```
type(scope): description

[optional body]

[optional footer]
```

Types:
- `feat`: Tính năng mới
- `fix`: Bug fix
- `docs`: Thay đổi documentation
- `style`: Formatting, không thay đổi code
- `refactor`: Code refactoring
- `test`: Thêm/sửa tests
- `chore`: Maintenance tasks

Examples:
```
feat(auth): add session key rotation

Implement automatic session key rotation every hour
to improve security for long-running connections.

Closes #123
```

### 2. Pre-Submit Checklist

- [ ] Code builds without errors
- [ ] All tests pass
- [ ] New features have tests
- [ ] Documentation updated
- [ ] No linting errors
- [ ] Commit messages follow convention

### 3. Create Pull Request

1. Push changes to your fork
2. Open PR against `main` branch
3. Fill out PR template
4. Request review from maintainers
5. Address feedback

### PR Template

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
How to test these changes

## Screenshots (if applicable)

## Checklist
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] No breaking changes
```

## 🐛 Bug Reports

### Template

```markdown
**Describe the bug**
Clear description of what the bug is.

**To Reproduce**
1. Go to '...'
2. Click on '...'
3. See error

**Expected behavior**
What you expected to happen.

**Environment**
- OS: [e.g., Ubuntu 22.04]
- Node.js: [e.g., 20.10.0]
- Rust: [e.g., 1.75.0]
- Docker: [e.g., 24.0.0]

**Additional context**
Any other relevant information.
```

## 💡 Feature Requests

### Template

```markdown
**Is your feature request related to a problem?**
Clear description of the problem.

**Describe the solution you'd like**
Clear description of what you want.

**Describe alternatives you've considered**
Any alternative solutions.

**Additional context**
Any other relevant information.
```

## 📁 Project Structure

Khi đóng góp, hãy đặt files đúng vị trí:

```
iot-verify-edge/
├── backend/src/
│   ├── controllers/    # Request handlers
│   ├── services/       # Business logic
│   ├── models/         # Data models
│   ├── middleware/     # Express middleware
│   └── utils/          # Helpers
├── edge-server/src/
│   ├── crypto/         # Encryption
│   ├── protocol/       # Protocol handlers
│   └── session/        # Session management
├── web-dashboard/src/
│   ├── components/     # React components
│   ├── pages/          # Route pages
│   ├── lib/            # Utilities
│   └── stores/         # State management
└── mobile-app/
    ├── app/            # Expo Router pages
    ├── components/     # Shared components
    └── lib/            # Utilities
```

## 🏷️ Issue Labels

| Label | Description |
|-------|-------------|
| `bug` | Something isn't working |
| `enhancement` | New feature request |
| `documentation` | Documentation improvement |
| `good first issue` | Good for newcomers |
| `help wanted` | Extra attention needed |
| `priority: high` | High priority |
| `priority: low` | Low priority |

## 📞 Getting Help

- **Discord**: [Join our community](https://discord.gg/iot-verify)
- **GitHub Discussions**: For questions and ideas
- **GitHub Issues**: For bugs and feature requests

## 🙏 Recognition

Contributors sẽ được ghi nhận trong:
- README.md
- Release notes
- Contributors page

Cảm ơn bạn đã đóng góp cho IoT Verify Edge! 🎉
