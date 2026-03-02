/**
 * Authentication Service
 */

import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';
const REFRESH_TOKEN_EXPIRES_IN = process.env.REFRESH_TOKEN_EXPIRES_IN || '7d';

export interface JwtPayload {
  userId: string;
  email: string;
  role: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

/**
 * Hash a password
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

/**
 * Verify password against hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Generate JWT tokens
 */
export function generateTokens(payload: JwtPayload): AuthTokens {
  const accessToken = jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });
  
  const refreshToken = jwt.sign(
    { userId: payload.userId, type: 'refresh' },
    JWT_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRES_IN }
  );
  
  return {
    accessToken,
    refreshToken,
    expiresIn: 86400, // 24 hours in seconds
  };
}

/**
 * Verify JWT token
 */
export function verifyToken(token: string): JwtPayload {
  try {
    return jwt.verify(token, JWT_SECRET) as JwtPayload;
  } catch (error) {
    throw new AppError('Invalid or expired token', 401);
  }
}

/**
 * Register a new user
 */
export async function registerUser(
  email: string,
  password: string,
  name?: string
): Promise<{ user: any; tokens: AuthTokens }> {
  // Check if user exists
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });
  
  if (existingUser) {
    throw new AppError('Email already registered', 409);
  }
  
  // Hash password
  const passwordHash = await hashPassword(password);
  
  // Create user
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      name,
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      createdAt: true,
    },
  });
  
  // Generate tokens
  const tokens = generateTokens({
    userId: user.id,
    email: user.email,
    role: user.role,
  });
  
  // Create session
  await prisma.userSession.create({
    data: {
      userId: user.id,
      token: tokens.refreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    },
  });
  
  logger.info(`User registered: ${email}`);
  
  return { user, tokens };
}

/**
 * Login user
 */
export async function loginUser(
  email: string,
  password: string,
  ipAddress?: string,
  userAgent?: string
): Promise<{ user: any; tokens: AuthTokens }> {
  // Find user
  const user = await prisma.user.findUnique({
    where: { email },
  });
  
  if (!user) {
    throw new AppError('Invalid credentials', 401);
  }
  
  if (!user.isActive) {
    throw new AppError('Account is disabled', 403);
  }
  
  // Verify password
  const isValid = await verifyPassword(password, user.passwordHash);
  
  if (!isValid) {
    throw new AppError('Invalid credentials', 401);
  }
  
  // Generate tokens
  const tokens = generateTokens({
    userId: user.id,
    email: user.email,
    role: user.role,
  });
  
  // Create session
  await prisma.userSession.create({
    data: {
      userId: user.id,
      token: tokens.refreshToken,
      ipAddress,
      userAgent,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });
  
  // Update last login
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });
  
  logger.info(`User logged in: ${email}`);
  
  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    tokens,
  };
}

/**
 * Refresh access token
 */
export async function refreshAccessToken(refreshToken: string): Promise<AuthTokens> {
  // Verify token
  let payload: any;
  try {
    payload = jwt.verify(refreshToken, JWT_SECRET);
  } catch {
    throw new AppError('Invalid refresh token', 401);
  }
  
  if (payload.type !== 'refresh') {
    throw new AppError('Invalid token type', 401);
  }
  
  // Find session
  const session = await prisma.userSession.findUnique({
    where: { token: refreshToken },
    include: { user: true },
  });
  
  if (!session || session.expiresAt < new Date()) {
    throw new AppError('Session expired', 401);
  }
  
  // Generate new tokens
  const tokens = generateTokens({
    userId: session.user.id,
    email: session.user.email,
    role: session.user.role,
  });
  
  // Update session
  await prisma.userSession.update({
    where: { id: session.id },
    data: {
      token: tokens.refreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });
  
  return tokens;
}

/**
 * Logout user
 */
export async function logoutUser(userId: string, refreshToken?: string): Promise<void> {
  if (refreshToken) {
    // Delete specific session
    await prisma.userSession.deleteMany({
      where: {
        userId,
        token: refreshToken,
      },
    });
  } else {
    // Delete all sessions
    await prisma.userSession.deleteMany({
      where: { userId },
    });
  }
  
  logger.info(`User logged out: ${userId}`);
}
