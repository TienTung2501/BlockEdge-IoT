# Coding Standards & Best Practices

## IoT Verify Edge - Hướng dẫn Phát triển

| Thông tin tài liệu | |
|-------------------|---|
| **Phiên bản** | 1.0.0 |
| **Ngày tạo** | 2024-01-22 |
| **Cập nhật lần cuối** | 2024-02-05 |
| **Áp dụng cho** | Tất cả dự án IoT Verify Edge |

---

## Mục lục

1. [Tổng quan](#1-tổng-quan)
2. [TypeScript / JavaScript](#2-typescript--javascript)
3. [Rust](#3-rust)
4. [React / React Native](#4-react--react-native)
5. [Aiken (Smart Contracts)](#5-aiken-smart-contracts)
6. [Git Workflow](#6-git-workflow)
7. [Code Review](#7-code-review)
8. [Testing](#8-testing)
9. [Documentation](#9-documentation)
10. [Security Best Practices](#10-security-best-practices)

---

## 1. Tổng quan

### 1.1 Mục đích

Tài liệu này định nghĩa các coding standards và best practices cho dự án IoT Verify Edge, nhằm:

- Đảm bảo code consistency across team
- Nâng cao code quality và maintainability
- Giảm bugs và security vulnerabilities
- Dễ dàng onboarding developers mới

### 1.2 Nguyên tắc chung

| # | Nguyên tắc | Mô tả |
|---|-----------|-------|
| 1 | **Readability First** | Code được đọc nhiều hơn viết |
| 2 | **Keep It Simple** | Tránh over-engineering |
| 3 | **DRY (Don't Repeat Yourself)** | Tái sử dụng, không copy-paste |
| 4 | **Single Responsibility** | Mỗi function/class làm một việc |
| 5 | **Fail Fast** | Phát hiện lỗi sớm, xử lý ngay |
| 6 | **Security by Default** | Security là requirement, không phải afterthought |

### 1.3 Công cụ bắt buộc

| Tool | Purpose | Config File |
|------|---------|-------------|
| ESLint | TypeScript/JavaScript linting | `.eslintrc.js` |
| Prettier | Code formatting | `.prettierrc` |
| Rustfmt | Rust formatting | `rustfmt.toml` |
| Clippy | Rust linting | `clippy.toml` |
| Husky | Git hooks | `.husky/` |
| lint-staged | Pre-commit linting | `package.json` |

---

## 2. TypeScript / JavaScript

### 2.1 Naming Conventions

```typescript
// ✅ Files & Folders
// - kebab-case cho files
// - PascalCase cho React components

src/
  services/
    device-service.ts        // service file
    auth-service.ts
  components/
    DeviceCard.tsx           // React component
    AlertBanner.tsx
  utils/
    date-formatter.ts
    crypto-helpers.ts
  types/
    device.types.ts          // type definitions
    api.types.ts

// ✅ Variables & Functions
// - camelCase cho variables và functions
// - PascalCase cho classes và types
// - SCREAMING_SNAKE_CASE cho constants

const deviceCount = 10;                      // variable
const MAX_RETRY_ATTEMPTS = 3;                // constant
const API_BASE_URL = 'https://api.example.com';

function getDeviceById(id: string): Device { } // function
async function fetchDevices(): Promise<Device[]> { }

class DeviceService { }                       // class
interface DeviceConfig { }                    // interface
type DeviceStatus = 'active' | 'inactive';   // type

// ✅ Boolean variables - use is/has/should prefix
const isActive = true;
const hasPermission = false;
const shouldRefresh = true;
const canEdit = user.role === 'admin';

// ✅ Event handlers - use handle prefix
const handleClick = () => { };
const handleSubmit = (data: FormData) => { };
const handleDeviceConnect = (device: Device) => { };

// ❌ Bad naming
const d = 10;                                // unclear
const devicecount = 10;                      // wrong case
const get_device = () => { };                // wrong case
const doStuff = () => { };                   // unclear purpose
```

### 2.2 Type Safety

```typescript
// ✅ Always use explicit types for function parameters and returns
function calculatePrice(quantity: number, unitPrice: number): number {
  return quantity * unitPrice;
}

// ✅ Use interfaces for object shapes
interface Device {
  id: string;
  name: string;
  status: DeviceStatus;
  createdAt: Date;
  metadata?: Record<string, unknown>;
}

// ✅ Use type for unions and intersections
type DeviceStatus = 'active' | 'inactive' | 'pending';
type DeviceWithSession = Device & { session: Session };

// ✅ Use generics for reusable types
interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta: {
    requestId: string;
    timestamp: Date;
  };
}

async function fetchDevice(id: string): Promise<ApiResponse<Device>> { }

// ✅ Avoid 'any' - use 'unknown' if type is truly unknown
function parseJson(json: string): unknown {
  return JSON.parse(json);
}

// ✅ Use type guards for narrowing
function isDevice(obj: unknown): obj is Device {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'id' in obj &&
    'name' in obj
  );
}

// ✅ Use const assertions for literal types
const DEVICE_TYPES = ['sensor', 'actuator', 'gateway'] as const;
type DeviceType = typeof DEVICE_TYPES[number];

// ❌ Avoid
const data: any = fetchData();              // no 'any'
function process(input) { }                  // no implicit any
```

### 2.3 Functions

```typescript
// ✅ Single responsibility - one function, one purpose
// Bad
function handleDevice(device: Device, action: string) {
  if (action === 'activate') {
    // 50 lines of activation code
  } else if (action === 'deactivate') {
    // 50 lines of deactivation code
  }
}

// Good
function activateDevice(device: Device): Promise<Device> {
  // focused activation logic
}

function deactivateDevice(device: Device): Promise<Device> {
  // focused deactivation logic
}

// ✅ Small functions - ideally < 20 lines
// ✅ Max 3-4 parameters - use object for more
// Bad
function createDevice(
  name: string,
  type: string,
  publicKey: string,
  manufacturer: string,
  model: string,
  firmware: string
) { }

// Good
interface CreateDeviceParams {
  name: string;
  type: DeviceType;
  publicKey: string;
  manufacturer?: string;
  model?: string;
  firmware?: string;
}

function createDevice(params: CreateDeviceParams): Promise<Device> { }

// ✅ Use early returns to reduce nesting
// Bad
function processDevice(device: Device | null) {
  if (device) {
    if (device.status === 'active') {
      if (device.session) {
        // actual logic here, deeply nested
      }
    }
  }
}

// Good
function processDevice(device: Device | null) {
  if (!device) return;
  if (device.status !== 'active') return;
  if (!device.session) return;

  // actual logic here, not nested
}

// ✅ Pure functions when possible
// Pure - no side effects, same input = same output
function formatDeviceName(name: string, prefix: string): string {
  return `${prefix}-${name.toLowerCase()}`;
}
```

### 2.4 Error Handling

```typescript
// ✅ Use custom error classes
class DeviceNotFoundError extends Error {
  constructor(deviceId: string) {
    super(`Device not found: ${deviceId}`);
    this.name = 'DeviceNotFoundError';
  }
}

class AuthenticationError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'AuthenticationError';
  }
}

// ✅ Handle errors at the appropriate level
async function getDevice(id: string): Promise<Device> {
  const device = await deviceRepository.findById(id);
  
  if (!device) {
    throw new DeviceNotFoundError(id);
  }
  
  return device;
}

// ✅ Use try-catch for async operations
async function handleRequest(req: Request, res: Response) {
  try {
    const device = await getDevice(req.params.id);
    res.json({ success: true, data: device });
  } catch (error) {
    if (error instanceof DeviceNotFoundError) {
      res.status(404).json({ success: false, error: error.message });
    } else {
      logger.error('Unexpected error', { error });
      res.status(500).json({ success: false, error: 'Internal server error' });
    }
  }
}

// ✅ Use Result type for operations that can fail
type Result<T, E = Error> = 
  | { success: true; data: T }
  | { success: false; error: E };

async function validateDevice(device: Device): Promise<Result<Device, ValidationError>> {
  if (!device.name) {
    return { success: false, error: new ValidationError('Name is required') };
  }
  return { success: true, data: device };
}

// ✅ Never swallow errors silently
// Bad
try {
  await riskyOperation();
} catch (e) {
  // silently ignored!
}

// Good
try {
  await riskyOperation();
} catch (error) {
  logger.error('Operation failed', { error });
  throw error; // or handle appropriately
}
```

### 2.5 Async/Await

```typescript
// ✅ Always use async/await over .then()
// Bad
function fetchDevices() {
  return api.get('/devices')
    .then(response => response.data)
    .then(devices => devices.filter(d => d.status === 'active'))
    .catch(error => {
      console.error(error);
      throw error;
    });
}

// Good
async function fetchDevices(): Promise<Device[]> {
  try {
    const response = await api.get('/devices');
    return response.data.filter(d => d.status === 'active');
  } catch (error) {
    logger.error('Failed to fetch devices', { error });
    throw error;
  }
}

// ✅ Use Promise.all for parallel operations
async function fetchDashboardData(orgId: string): Promise<DashboardData> {
  const [devices, alerts, metrics] = await Promise.all([
    fetchDevices(orgId),
    fetchAlerts(orgId),
    fetchMetrics(orgId),
  ]);

  return { devices, alerts, metrics };
}

// ✅ Handle Promise.all errors properly
async function fetchWithFallback(): Promise<Data[]> {
  const results = await Promise.allSettled([
    fetchFromPrimary(),
    fetchFromSecondary(),
  ]);

  return results
    .filter((r): r is PromiseFulfilledResult<Data> => r.status === 'fulfilled')
    .map(r => r.value);
}

// ✅ Use for...of for sequential async operations
async function processDevicesSequentially(devices: Device[]) {
  for (const device of devices) {
    await processDevice(device); // waits for each
  }
}

// ✅ Avoid async in forEach (doesn't wait)
// Bad
devices.forEach(async (device) => {
  await processDevice(device); // doesn't wait!
});

// Good
await Promise.all(devices.map(device => processDevice(device)));
```

### 2.6 Imports & Exports

```typescript
// ✅ Use named exports for most cases
// device.service.ts
export class DeviceService { }
export function createDevice() { }
export interface Device { }

// ✅ Use default export for main class/function of a file
// DeviceCard.tsx
export default function DeviceCard() { }

// ✅ Import order (enforced by ESLint)
// 1. Node built-ins
import path from 'path';
import fs from 'fs';

// 2. External packages
import express from 'express';
import { z } from 'zod';

// 3. Internal modules (absolute paths)
import { DeviceService } from '@/services/device-service';
import { logger } from '@/utils/logger';

// 4. Relative imports
import { formatDate } from './helpers';
import type { Device } from './types';

// ✅ Use type imports for types only
import type { Device, DeviceStatus } from './types';

// ✅ Barrel exports for modules
// src/services/index.ts
export { DeviceService } from './device-service';
export { AuthService } from './auth-service';
export { PolicyService } from './policy-service';
```

---

## 3. Rust

### 3.1 Naming Conventions

```rust
// ✅ Files & Modules
// - snake_case for file names
// - snake_case for module names

src/
    main.rs
    lib.rs
    config.rs
    server/
        mod.rs
        tcp_handler.rs
        websocket_handler.rs
    protocol/
        mod.rs
        message.rs
        auth.rs
    crypto/
        mod.rs
        chacha20.rs
        session_key.rs

// ✅ Naming conventions
// - snake_case: functions, variables, modules
// - PascalCase: types, structs, enums, traits
// - SCREAMING_SNAKE_CASE: constants, statics

const MAX_CONNECTIONS: usize = 10_000;
static GLOBAL_CONFIG: Config = Config::new();

struct DeviceSession {
    device_id: String,
    session_key: [u8; 32],
    connected_at: DateTime<Utc>,
}

enum DeviceStatus {
    Active,
    Inactive,
    Pending,
}

trait Authenticatable {
    fn authenticate(&self, challenge: &[u8]) -> Result<Session, AuthError>;
}

fn process_message(msg: &Message) -> Result<Response, Error> {
    // implementation
}

// ✅ Lifetimes - single letter, 'a is most common
fn longest<'a>(x: &'a str, y: &'a str) -> &'a str {
    if x.len() > y.len() { x } else { y }
}

// ✅ Type parameters - single uppercase letter
struct Container<T> {
    items: Vec<T>,
}
```

### 3.2 Error Handling

```rust
// ✅ Use thiserror for custom errors
use thiserror::Error;

#[derive(Error, Debug)]
pub enum DeviceError {
    #[error("Device not found: {0}")]
    NotFound(String),
    
    #[error("Authentication failed: {0}")]
    AuthenticationFailed(String),
    
    #[error("Connection error: {0}")]
    ConnectionError(#[from] std::io::Error),
    
    #[error("Session expired")]
    SessionExpired,
}

// ✅ Use anyhow for application code
use anyhow::{Context, Result};

async fn process_device(device_id: &str) -> Result<Device> {
    let device = fetch_device(device_id)
        .await
        .context("Failed to fetch device")?;
    
    let session = authenticate_device(&device)
        .await
        .context("Device authentication failed")?;
    
    Ok(device)
}

// ✅ Use ? operator for propagation
fn read_config(path: &Path) -> Result<Config, ConfigError> {
    let content = std::fs::read_to_string(path)?;
    let config: Config = toml::from_str(&content)?;
    Ok(config)
}

// ✅ Handle errors at the right level
fn main() {
    if let Err(e) = run() {
        eprintln!("Application error: {e:#}");
        std::process::exit(1);
    }
}

// ✅ Use expect() for unrecoverable errors with good messages
let config = Config::load()
    .expect("Failed to load configuration - check config.toml exists");
```

### 3.3 Memory & Performance

```rust
// ✅ Use references instead of cloning when possible
// Bad
fn process(data: String) { }
process(my_string.clone());

// Good
fn process(data: &str) { }
process(&my_string);

// ✅ Use Cow for optional ownership
use std::borrow::Cow;

fn process_name(name: Cow<str>) -> String {
    if name.contains("_") {
        name.replace("_", "-") // clones only if needed
    } else {
        name.into_owned()
    }
}

// ✅ Use iterators instead of collecting when possible
// Bad
let active_devices: Vec<_> = devices
    .iter()
    .filter(|d| d.status == Status::Active)
    .collect();
for device in active_devices { }

// Good
for device in devices.iter().filter(|d| d.status == Status::Active) {
    // process directly
}

// ✅ Use capacity hints
let mut results = Vec::with_capacity(devices.len());

// ✅ Avoid unnecessary allocations in loops
// Bad
for i in 0..1000 {
    let key = format!("key_{}", i); // allocates each iteration
}

// Good
let mut key = String::with_capacity(10);
for i in 0..1000 {
    key.clear();
    write!(&mut key, "key_{}", i).unwrap();
}
```

### 3.4 Async Rust

```rust
// ✅ Use tokio for async runtime
use tokio;

#[tokio::main]
async fn main() {
    let server = Server::new(config).await;
    server.run().await;
}

// ✅ Use async traits with async-trait
use async_trait::async_trait;

#[async_trait]
trait Storage {
    async fn get(&self, key: &str) -> Result<Option<Vec<u8>>>;
    async fn set(&self, key: &str, value: &[u8]) -> Result<()>;
}

// ✅ Handle cancellation properly
use tokio::select;
use tokio_util::sync::CancellationToken;

async fn run_with_cancellation(token: CancellationToken) {
    loop {
        select! {
            _ = token.cancelled() => {
                println!("Shutting down gracefully");
                break;
            }
            result = do_work() => {
                // handle result
            }
        }
    }
}

// ✅ Use channels for communication
use tokio::sync::mpsc;

async fn message_processor(mut rx: mpsc::Receiver<Message>) {
    while let Some(msg) = rx.recv().await {
        process_message(msg).await;
    }
}
```

---

## 4. React / React Native

### 4.1 Component Structure

```tsx
// ✅ File structure for components
components/
  DeviceCard/
    DeviceCard.tsx        // main component
    DeviceCard.test.tsx   // tests
    DeviceCard.styles.ts  // styled-components or CSS-in-JS
    index.ts              // re-export

// ✅ Component file structure
// DeviceCard.tsx

import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
// External imports

import { useDeviceStatus } from '@/hooks/useDeviceStatus';
import { formatDate } from '@/utils/date';
// Internal imports

import type { Device } from '@/types';
// Type imports

import { Container, Title, StatusBadge } from './DeviceCard.styles';
// Local imports

// Types
interface DeviceCardProps {
  device: Device;
  onPress?: (device: Device) => void;
  showDetails?: boolean;
}

// Component
export function DeviceCard({ device, onPress, showDetails = false }: DeviceCardProps) {
  // Hooks first
  const [isExpanded, setIsExpanded] = useState(false);
  const { status, isOnline } = useDeviceStatus(device.id);

  // Effects
  useEffect(() => {
    // effect logic
  }, [device.id]);

  // Callbacks
  const handlePress = useCallback(() => {
    onPress?.(device);
  }, [device, onPress]);

  // Render
  return (
    <Container onPress={handlePress}>
      <Title>{device.name}</Title>
      <StatusBadge status={status} />
      {showDetails && isExpanded && (
        <DeviceDetails device={device} />
      )}
    </Container>
  );
}

// Default export for lazy loading
export default DeviceCard;
```

### 4.2 Hooks Best Practices

```tsx
// ✅ Custom hooks for reusable logic
// hooks/useDevices.ts
import { useState, useEffect, useCallback } from 'react';
import { deviceApi } from '@/services/api';
import type { Device } from '@/types';

interface UseDevicesOptions {
  status?: string;
  autoRefresh?: boolean;
}

interface UseDevicesResult {
  devices: Device[];
  isLoading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
}

export function useDevices(options: UseDevicesOptions = {}): UseDevicesResult {
  const [devices, setDevices] = useState<Device[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchDevices = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await deviceApi.list(options);
      setDevices(data);
    } catch (e) {
      setError(e instanceof Error ? e : new Error('Unknown error'));
    } finally {
      setIsLoading(false);
    }
  }, [options.status]);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  return { devices, isLoading, error, refetch: fetchDevices };
}

// ✅ Use appropriate hooks
// useState - for component state
const [count, setCount] = useState(0);

// useReducer - for complex state logic
const [state, dispatch] = useReducer(reducer, initialState);

// useRef - for mutable values that don't trigger re-render
const timerRef = useRef<NodeJS.Timeout>();

// useMemo - for expensive computations
const sortedDevices = useMemo(
  () => devices.sort((a, b) => a.name.localeCompare(b.name)),
  [devices]
);

// useCallback - for stable function references
const handleClick = useCallback(() => {
  // handler logic
}, [dependency]);

// ✅ Custom hook rules
// 1. Always start with 'use'
// 2. Only call hooks at top level
// 3. Only call hooks from React functions
```

### 4.3 State Management

```tsx
// ✅ Use appropriate state management
// Local state - useState/useReducer
// Shared state - Context API or Zustand
// Server state - React Query / TanStack Query

// ✅ React Query for server state
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

function DeviceList() {
  const { data: devices, isLoading, error } = useQuery({
    queryKey: ['devices'],
    queryFn: () => deviceApi.list(),
    staleTime: 5000,
  });

  const queryClient = useQueryClient();
  
  const mutation = useMutation({
    mutationFn: deviceApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['devices'] });
    },
  });

  // render...
}

// ✅ Zustand for global client state
import { create } from 'zustand';

interface AuthState {
  user: User | null;
  token: string | null;
  setUser: (user: User) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  setUser: (user) => set({ user }),
  logout: () => set({ user: null, token: null }),
}));

// ✅ Context for dependency injection
const ApiContext = createContext<ApiClient | null>(null);

export function ApiProvider({ children }: { children: React.ReactNode }) {
  const client = useMemo(() => new ApiClient(), []);
  return (
    <ApiContext.Provider value={client}>
      {children}
    </ApiContext.Provider>
  );
}

export function useApi() {
  const context = useContext(ApiContext);
  if (!context) {
    throw new Error('useApi must be used within ApiProvider');
  }
  return context;
}
```

### 4.4 Performance

```tsx
// ✅ Memoize expensive components
const DeviceCard = React.memo(function DeviceCard({ device }: Props) {
  return (
    // render
  );
});

// ✅ Use virtualized lists for long lists
import { FlashList } from '@shopify/flash-list'; // React Native
import { VirtualizedList } from 'react-window';   // React Web

function DeviceList({ devices }: { devices: Device[] }) {
  return (
    <FlashList
      data={devices}
      renderItem={({ item }) => <DeviceCard device={item} />}
      estimatedItemSize={80}
    />
  );
}

// ✅ Lazy load components
const DashboardCharts = React.lazy(() => import('./DashboardCharts'));

function Dashboard() {
  return (
    <Suspense fallback={<Loading />}>
      <DashboardCharts />
    </Suspense>
  );
}

// ✅ Avoid inline functions in renders (when it matters)
// Less optimal
<Button onPress={() => handlePress(item.id)} />

// More optimal
const handleItemPress = useCallback((id: string) => {
  // handle
}, []);

<Button onPress={handleItemPress} />
```

---

## 5. Aiken (Smart Contracts)

### 5.1 Naming & Structure

```aiken
// ✅ File structure
validators/
    identity_registry.ak
    session_key_registry.ak
    hobac_controller.ak

// ✅ Naming conventions
// - snake_case for functions and variables
// - PascalCase for types

type DeviceIdentity {
    device_id: ByteArray,
    public_key: ByteArray,
    owner: Address,
    status: Int,
    created_at: Int,
}

type Action {
    Register
    Activate
    Deactivate
    UpdateKey
}

fn validate_signature(
    message: ByteArray,
    signature: ByteArray,
    public_key: ByteArray,
) -> Bool {
    // implementation
}
```

### 5.2 Validator Best Practices

```aiken
// ✅ Clear validator structure
validator identity_registry {
    spend(
        datum: Option<DeviceIdentity>,
        redeemer: Action,
        own_ref: OutputReference,
        tx: Transaction,
    ) -> Bool {
        // 1. Extract datum
        expect Some(identity) = datum
        
        // 2. Validate action
        when redeemer is {
            Register -> validate_register(identity, tx)
            Activate -> validate_activate(identity, tx)
            Deactivate -> validate_deactivate(identity, tx)
            UpdateKey -> validate_update_key(identity, tx)
        }
    }
}

// ✅ Separate validation logic
fn validate_register(identity: DeviceIdentity, tx: Transaction) -> Bool {
    // Check device_id is unique
    // Check public_key format
    // Check owner signature
    and {
        is_valid_device_id(identity.device_id),
        is_valid_public_key(identity.public_key),
        is_signed_by_owner(tx, identity.owner),
    }
}

// ✅ Use expect for pattern matching
fn get_own_input(tx: Transaction, own_ref: OutputReference) -> Input {
    expect Some(input) = 
        tx.inputs
            |> list.find(fn(input) { input.output_reference == own_ref })
    input
}

// ✅ Clear error messages via traces
fn validate_owner(identity: DeviceIdentity, tx: Transaction) -> Bool {
    if is_signed_by(tx, identity.owner) {
        True
    } else {
        trace @"Validation failed: transaction not signed by device owner"
        False
    }
}
```

---

## 6. Git Workflow

### 6.1 Branching Strategy

```
main (production)
  │
  ├── develop (staging)
  │     │
  │     ├── feature/IOT-123-device-registration
  │     ├── feature/IOT-124-session-key-rotation
  │     ├── bugfix/IOT-125-auth-timeout
  │     └── hotfix/IOT-126-critical-security-fix
  │
  └── release/v1.2.0
```

**Branch Naming:**

| Type | Pattern | Example |
|------|---------|---------|
| Feature | `feature/{ticket}-{description}` | `feature/IOT-123-device-registration` |
| Bugfix | `bugfix/{ticket}-{description}` | `bugfix/IOT-125-auth-timeout` |
| Hotfix | `hotfix/{ticket}-{description}` | `hotfix/IOT-126-security-fix` |
| Release | `release/v{version}` | `release/v1.2.0` |

### 6.2 Commit Messages

```
# Format
<type>(<scope>): <description>

[optional body]

[optional footer]

# Types
feat:     New feature
fix:      Bug fix
docs:     Documentation only
style:    Formatting, no code change
refactor: Code change that neither fixes a bug nor adds a feature
perf:     Performance improvement
test:     Adding or correcting tests
chore:    Build, CI, or auxiliary tool changes

# Examples
feat(devices): add device registration endpoint

Implement POST /devices endpoint with:
- Input validation using Zod
- Blockchain identity registration
- Activation token generation

Closes #123

fix(auth): resolve session key rotation timing issue

The previous implementation had a race condition when
rotating keys near the expiration time.

Fixes #125

docs(api): update authentication examples

refactor(crypto): extract ChaCha20 to separate module
```

### 6.3 Pull Request Guidelines

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Related Issues
Closes #123

## Checklist
- [ ] Code follows project style guidelines
- [ ] Self-review completed
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] No new warnings

## Screenshots (if applicable)

## Testing Instructions
1. Step one
2. Step two
```

---

## 7. Code Review

### 7.1 Review Checklist

```markdown
## Functionality
- [ ] Code does what it's supposed to do
- [ ] Edge cases are handled
- [ ] Error handling is appropriate

## Code Quality
- [ ] Code is readable and self-documenting
- [ ] No code duplication
- [ ] Functions are focused and small
- [ ] Naming is clear and consistent

## Security
- [ ] No hardcoded secrets
- [ ] Input validation is present
- [ ] No SQL injection vulnerabilities
- [ ] Authentication/authorization checked

## Performance
- [ ] No obvious performance issues
- [ ] Database queries are optimized
- [ ] No memory leaks

## Testing
- [ ] Tests are present and passing
- [ ] Tests cover edge cases
- [ ] Test names are descriptive

## Documentation
- [ ] Public APIs are documented
- [ ] Complex logic is commented
- [ ] README updated if needed
```

### 7.2 Review Etiquette

**For Reviewers:**
- Be constructive, not critical
- Explain "why", not just "what"
- Suggest, don't demand
- Approve when good enough, not perfect
- Respond within 24 hours

**For Authors:**
- Keep PRs small (< 400 lines)
- Provide context in description
- Respond to all comments
- Don't take feedback personally

---

## 8. Testing

### 8.1 Testing Pyramid

```
         ╱╲
        ╱  ╲       E2E Tests (10%)
       ╱────╲      - User journeys
      ╱      ╲     - Critical paths
     ╱────────╲
    ╱          ╲   Integration Tests (20%)
   ╱────────────╲  - API endpoints
  ╱              ╲ - Database operations
 ╱────────────────╲
╱                  ╲ Unit Tests (70%)
╲                  ╱ - Functions
 ╲────────────────╱  - Classes
  ╲              ╱   - Modules
```

### 8.2 Testing Standards

```typescript
// ✅ Test file naming
device-service.ts      → device-service.test.ts
DeviceCard.tsx         → DeviceCard.test.tsx

// ✅ Test structure (AAA pattern)
describe('DeviceService', () => {
  describe('registerDevice', () => {
    it('should create a new device with valid input', async () => {
      // Arrange
      const input = createMockDeviceInput();
      const expectedDevice = createMockDevice();
      mockRepository.create.mockResolvedValue(expectedDevice);

      // Act
      const result = await service.registerDevice(input);

      // Assert
      expect(result).toEqual(expectedDevice);
      expect(mockRepository.create).toHaveBeenCalledWith(input);
    });

    it('should throw ValidationError when name is missing', async () => {
      // Arrange
      const input = createMockDeviceInput({ name: '' });

      // Act & Assert
      await expect(service.registerDevice(input))
        .rejects
        .toThrow(ValidationError);
    });
  });
});

// ✅ Descriptive test names
// Bad
it('should work', () => {});
it('test device', () => {});

// Good
it('should return device by ID when device exists', () => {});
it('should throw DeviceNotFoundError when device does not exist', () => {});
it('should activate device and update blockchain status', () => {});

// ✅ One assertion per test (ideally)
// Bad
it('should handle device', () => {
  expect(device.name).toBe('Test');
  expect(device.status).toBe('active');
  expect(device.createdAt).toBeDefined();
});

// Good
it('should have correct name', () => {
  expect(device.name).toBe('Test');
});

it('should have active status', () => {
  expect(device.status).toBe('active');
});
```

---

## 9. Documentation

### 9.1 Code Comments

```typescript
// ✅ Explain "why", not "what"
// Bad
// Increment counter
counter++;

// Good
// Track retry attempts to prevent infinite loops
retryCount++;

// ✅ Document complex algorithms
/**
 * Evaluates access policies using the HoBAC algorithm.
 * 
 * Algorithm:
 * 1. Find all policies that match the subject
 * 2. Filter by resource and action
 * 3. Evaluate conditions against context
 * 4. Apply conflict resolution (deny wins, then priority)
 * 5. Return decision with matched policy
 * 
 * @see https://docs.iotverify.example.com/hobac-algorithm
 */
function evaluateAccess(request: AccessRequest): AccessDecision {
  // implementation
}

// ✅ Use JSDoc for public APIs
/**
 * Registers a new IoT device in the system.
 * 
 * @param params - Device registration parameters
 * @param params.deviceUid - Unique device identifier
 * @param params.name - Human-readable device name
 * @param params.publicKey - Ed25519 public key (32 bytes hex)
 * @returns The created device with activation token
 * @throws {ValidationError} If input validation fails
 * @throws {ConflictError} If device_uid already exists
 * 
 * @example
 * ```typescript
 * const device = await registerDevice({
 *   deviceUid: 'device-001',
 *   name: 'Temperature Sensor',
 *   publicKey: '...',
 * });
 * ```
 */
async function registerDevice(params: RegisterDeviceParams): Promise<Device> {
  // implementation
}

// ✅ TODO comments with context
// TODO(IOT-456): Implement batch device registration
// Currently limited to single device, need to support CSV import

// FIXME(IOT-789): Race condition in key rotation
// Temporary workaround: extended grace period to 10 minutes
```

### 9.2 README Standards

```markdown
# Project Name

Brief description of what this project does.

## Prerequisites

- Node.js 18+
- PostgreSQL 15+
- Redis 7+

## Installation

```bash
npm install
cp .env.example .env
npm run db:migrate
```

## Configuration

| Variable | Description | Default |
|----------|-------------|---------|
| DATABASE_URL | PostgreSQL connection string | - |
| REDIS_URL | Redis connection string | - |

## Usage

```bash
npm run dev      # Development mode
npm run build    # Build for production
npm run start    # Production mode
npm run test     # Run tests
```

## Project Structure

```
src/
  services/     # Business logic
  routes/       # API routes
  middleware/   # Express middleware
  utils/        # Utility functions
```

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md)

## License

MIT
```

---

## 10. Security Best Practices

### 10.1 Input Validation

```typescript
// ✅ Always validate input with Zod
import { z } from 'zod';

const DeviceInputSchema = z.object({
  deviceUid: z.string().min(1).max(64),
  name: z.string().min(1).max(255),
  publicKey: z.string().length(64).regex(/^[a-f0-9]+$/i),
  deviceType: z.enum(['sensor', 'actuator', 'gateway']),
  metadata: z.record(z.unknown()).optional(),
});

type DeviceInput = z.infer<typeof DeviceInputSchema>;

function createDevice(input: unknown): Device {
  const validated = DeviceInputSchema.parse(input);
  // safe to use validated data
}

// ✅ Validate at API boundaries
app.post('/devices', async (req, res) => {
  const result = DeviceInputSchema.safeParse(req.body);
  
  if (!result.success) {
    return res.status(400).json({
      error: 'Validation failed',
      details: result.error.issues,
    });
  }
  
  const device = await deviceService.create(result.data);
  res.status(201).json(device);
});
```

### 10.2 Secrets Management

```typescript
// ❌ Never hardcode secrets
const API_KEY = 'sk_live_abc123';  // BAD!

// ✅ Use environment variables
const API_KEY = process.env.API_KEY;
if (!API_KEY) {
  throw new Error('API_KEY environment variable is required');
}

// ✅ Use a secrets manager in production
import { SecretsManager } from '@aws-sdk/client-secrets-manager';

async function getSecret(secretName: string): Promise<string> {
  const client = new SecretsManager();
  const response = await client.getSecretValue({ SecretId: secretName });
  return response.SecretString!;
}

// ✅ Never log secrets
logger.info('Connecting to API', { 
  url: config.apiUrl,
  // apiKey: config.apiKey,  // NEVER log this
});
```

### 10.3 Authentication & Authorization

```typescript
// ✅ Always verify tokens
async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }
  
  try {
    const payload = await verifyToken(token);
    req.user = payload;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// ✅ Check authorization for every operation
async function getDevice(req: Request, res: Response) {
  const device = await deviceService.findById(req.params.id);
  
  if (!device) {
    return res.status(404).json({ error: 'Device not found' });
  }
  
  // Check user can access this device
  const canAccess = await policyEngine.evaluate({
    subject: req.user,
    resource: device,
    action: 'read',
  });
  
  if (!canAccess) {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  res.json(device);
}

// ✅ Use constant-time comparison for secrets
import { timingSafeEqual } from 'crypto';

function verifySignature(expected: Buffer, actual: Buffer): boolean {
  if (expected.length !== actual.length) {
    return false;
  }
  return timingSafeEqual(expected, actual);
}
```

### 10.4 SQL Injection Prevention

```typescript
// ❌ Never use string interpolation
const query = `SELECT * FROM devices WHERE id = '${deviceId}'`;  // VULNERABLE!

// ✅ Use parameterized queries
const result = await db.query(
  'SELECT * FROM devices WHERE id = $1',
  [deviceId]
);

// ✅ Use an ORM with proper escaping
const device = await prisma.device.findUnique({
  where: { id: deviceId },
});
```

---

## Phụ lục

### A. ESLint Configuration

```javascript
// .eslintrc.js
module.exports = {
  parser: '@typescript-eslint/parser',
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:react-hooks/recommended',
    'prettier',
  ],
  rules: {
    '@typescript-eslint/explicit-function-return-type': 'warn',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    '@typescript-eslint/no-explicit-any': 'error',
    'no-console': 'warn',
  },
};
```

### B. Prettier Configuration

```json
// .prettierrc
{
  "semi": true,
  "singleQuote": true,
  "tabWidth": 2,
  "trailingComma": "es5",
  "printWidth": 100,
  "arrowParens": "avoid"
}
```

### C. Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0.0 | 2024-01-22 | Dev Team | Initial release |

---

*Tài liệu này được kiểm soát phiên bản và cập nhật định kỳ.*
