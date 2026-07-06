/**
 * Authentication Middleware
 * JWT validation, permission checking
 */

import { Request, Response, NextFunction } from 'express';
import * as jwt from 'jsonwebtoken';
import { getDB } from '../database';
import { RequestContext } from '../types';

declare global {
  namespace Express {
    interface Request {
      context?: RequestContext;
    }
  }
}

interface CachedAuth {
  isActive: boolean;
  roles: string[];
  permissions: string[];
  fetchedAt: number;
}

// Roles/permissions are re-read from the DB (not trusted from the token)
// so revocations and deactivations take effect within AUTH_CACHE_TTL_MS.
const AUTH_CACHE_TTL_MS = 60_000;
const authCache = new Map<string, CachedAuth>();

/** Drop cached roles/permissions for a user (call after role changes). */
export function invalidateAuthCache(userId: string): void {
  authCache.delete(userId);
}

async function loadUserAuth(userId: string): Promise<CachedAuth | null> {
  const cached = authCache.get(userId);
  if (cached && Date.now() - cached.fetchedAt < AUTH_CACHE_TTL_MS) {
    return cached;
  }

  const db = getDB();
  const user = await db('users').where({ id: userId }).first();
  if (!user) return null;

  const roles = await db('user_roles')
    .where({ user_id: userId })
    .join('roles', 'user_roles.role_id', 'roles.id')
    .select('roles.id', 'roles.name');

  const permissions = roles.length
    ? await db('role_permissions')
        .whereIn('role_id', roles.map((r: any) => r.id))
        .join('permissions', 'role_permissions.permission_id', 'permissions.id')
        .distinct('permissions.name')
    : [];

  const entry: CachedAuth = {
    isActive: user.is_active,
    roles: roles.map((r: any) => r.name),
    permissions: permissions.map((p: any) => p.name),
    fetchedAt: Date.now(),
  };
  authCache.set(userId, entry);
  return entry;
}

export function createAuthMiddleware(jwtSecret: string) {
  return async function authMiddleware(req: Request, res: Response, next: NextFunction) {
    let decoded: any;
    try {
      const token = req.headers.authorization?.replace('Bearer ', '');

      if (!token) {
        return res.status(401).json({ error: 'No token provided' });
      }

      decoded = jwt.verify(token, jwtSecret);
    } catch (error) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    try {
      const auth = await loadUserAuth(decoded.userId);
      if (!auth || !auth.isActive) {
        return res.status(401).json({ error: 'Account is inactive' });
      }

      req.context = {
        tenantId: decoded.tenantId,
        userId: decoded.userId,
        roles: auth.roles,
        permissions: auth.permissions,
        correlationId: req.headers['x-correlation-id'] as string || decoded.correlationId,
      };

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Permission check middleware
 */
export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.context?.permissions.includes(permission)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

/**
 * Role check middleware
 */
export function requireRole(role: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.context?.roles.includes(role)) {
      return res.status(403).json({ error: 'Insufficient roles' });
    }
    next();
  };
}

/**
 * Tenant isolation middleware
 */
export function tenantMiddleware(req: Request, res: Response, next: NextFunction) {
  if (!req.context?.tenantId) {
    return res.status(400).json({ error: 'Tenant ID required' });
  }
  next();
}

export default {
  createAuthMiddleware,
  requirePermission,
  requireRole,
  tenantMiddleware,
};
