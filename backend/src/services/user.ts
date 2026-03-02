/**
 * User Service
 * 
 * Handles user management:
 * - CRUD operations
 * - Role management
 * - Profile updates
 */

import { prisma } from '../lib/prisma';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { hashPassword } from './auth';

// ============================================================================
// INTERFACES
// ============================================================================

export interface CreateUserInput {
  email: string;
  password: string;
  name?: string;
  role?: 'ADMIN' | 'USER' | 'OPERATOR' | 'VIEWER';
}

export interface UpdateUserInput {
  name?: string;
  role?: 'ADMIN' | 'USER' | 'OPERATOR' | 'VIEWER';
  isActive?: boolean;
}

export interface UserFilterOptions {
  role?: string;
  isActive?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

// ============================================================================
// USER CRUD
// ============================================================================

/**
 * Create a new user
 */
export async function createUser(input: CreateUserInput): Promise<any> {
  const { email, password, name, role } = input;

  // Check if email exists
  const existing = await prisma.user.findUnique({
    where: { email },
  });

  if (existing) {
    throw new AppError('Email already registered', 409);
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new AppError('Invalid email format', 400);
  }

  // Validate password strength
  if (password.length < 8) {
    throw new AppError('Password must be at least 8 characters', 400);
  }

  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      name,
      role: role || 'USER',
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });

  logger.info(`User created: ${email}`);

  return user;
}

/**
 * Get user by ID
 */
export async function getUserById(id: string): Promise<any> {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      emailVerified: true,
      walletAddress: true,
      createdAt: true,
      updatedAt: true,
      lastLoginAt: true,
      _count: {
        select: {
          devices: true,
        },
      },
    },
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  return user;
}

/**
 * Get user by email
 */
export async function getUserByEmail(email: string): Promise<any> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  return user;
}

/**
 * List users with filters
 */
export async function listUsers(
  options: UserFilterOptions
): Promise<{ users: any[]; total: number; page: number; limit: number }> {
  const { role, isActive, search, page = 1, limit = 20 } = options;
  const skip = (page - 1) * limit;

  const where: any = {};
  if (role) where.role = role;
  if (isActive !== undefined) where.isActive = isActive;
  if (search) {
    where.OR = [
      { email: { contains: search, mode: 'insensitive' } },
      { name: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        _count: {
          select: {
            devices: true,
          },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return { users, total, page, limit };
}

/**
 * Update user
 */
export async function updateUser(id: string, updates: UpdateUserInput): Promise<any> {
  const user = await prisma.user.findUnique({
    where: { id },
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...updates,
      updatedAt: new Date(),
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      updatedAt: true,
    },
  });

  logger.info(`User updated: ${user.email}`);

  return updated;
}

/**
 * Delete user
 */
export async function deleteUser(id: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      _count: {
        select: { devices: true },
      },
    },
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  // Check if user has devices
  if (user._count.devices > 0) {
    throw new AppError(
      'Cannot delete user with associated devices. Transfer or delete devices first.',
      400
    );
  }

  await prisma.user.delete({
    where: { id },
  });

  logger.info(`User deleted: ${user.email}`);
}

/**
 * Change user password
 */
export async function changePassword(
  id: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id },
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  // Verify current password
  const { verifyPassword } = await import('./auth');
  const isValid = await verifyPassword(currentPassword, user.passwordHash);

  if (!isValid) {
    throw new AppError('Current password is incorrect', 401);
  }

  // Validate new password
  if (newPassword.length < 8) {
    throw new AppError('New password must be at least 8 characters', 400);
  }

  const passwordHash = await hashPassword(newPassword);

  await prisma.user.update({
    where: { id },
    data: { passwordHash, updatedAt: new Date() },
  });

  // Invalidate all sessions
  await prisma.userSession.deleteMany({
    where: { userId: id },
  });

  logger.info(`Password changed for user: ${user.email}`);
}

/**
 * Set user active status
 */
export async function setUserActive(id: string, isActive: boolean): Promise<any> {
  const user = await prisma.user.findUnique({
    where: { id },
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  const updated = await prisma.user.update({
    where: { id },
    data: { isActive, updatedAt: new Date() },
    select: {
      id: true,
      email: true,
      isActive: true,
    },
  });

  // If deactivating, invalidate sessions
  if (!isActive) {
    await prisma.userSession.deleteMany({
      where: { userId: id },
    });
  }

  logger.info(`User ${isActive ? 'activated' : 'deactivated'}: ${user.email}`);

  return updated;
}

/**
 * Update user wallet address
 */
export async function updateWalletAddress(
  id: string,
  walletAddress: string,
  publicKey?: string
): Promise<any> {
  const user = await prisma.user.findUnique({
    where: { id },
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  // Check if wallet already used
  const existingWallet = await prisma.user.findUnique({
    where: { walletAddress },
  });

  if (existingWallet && existingWallet.id !== id) {
    throw new AppError('Wallet address already in use', 409);
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      walletAddress,
      publicKey,
      updatedAt: new Date(),
    },
    select: {
      id: true,
      email: true,
      walletAddress: true,
    },
  });

  logger.info(`Wallet updated for user: ${user.email}`);

  return updated;
}

/**
 * Get user's devices
 */
export async function getUserDevices(
  userId: string,
  options: { page?: number; limit?: number } = {}
): Promise<{ devices: any[]; total: number }> {
  const { page = 1, limit = 20 } = options;
  const skip = (page - 1) * limit;

  const [devices, total] = await Promise.all([
    prisma.device.findMany({
      where: { ownerId: userId },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        deviceId: true,
        name: true,
        type: true,
        status: true,
        lastSeenAt: true,
        createdAt: true,
      },
    }),
    prisma.device.count({ where: { ownerId: userId } }),
  ]);

  return { devices, total };
}

// ============================================================================
// EXPORT
// ============================================================================

export const userService = {
  createUser,
  getUserById,
  getUserByEmail,
  listUsers,
  updateUser,
  deleteUser,
  changePassword,
  setUserActive,
  updateWalletAddress,
  getUserDevices,
};
