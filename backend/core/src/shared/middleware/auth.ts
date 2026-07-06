/**
 * Authentication Middleware
 * JWT validation, permission checking
 */

import { Request, Response, NextFunction } from 'express';
import * as jwt from 'jsonwebtoken';
import { RequestContext } from '../types';

declare global {
  namespace Express {
    interface Request {
      context?: RequestContext;
    }
  }
}

export function createAuthMiddleware(jwtSecret: string) {
  return function authMiddleware(req: Request, res: Response, next: NextFunction) {
    try {
      const token = req.headers.authorization?.replace('Bearer ', '');

      if (!token) {
        return res.status(401).json({ error: 'No token provided' });
      }

      const decoded = jwt.verify(token, jwtSecret) as any;

    req.context = {
      tenantId: decoded.tenantId,
      userId: decoded.userId,
      roles: decoded.roles || [],
      permissions: decoded.permissions || [],
      correlationId: req.headers['x-correlation-id'] as string || decoded.correlationId,
    };

      next();
    } catch (error) {
      res.status(401).json({ error: 'Invalid token' });
    }
  };
}

export const authMiddleware = createAuthMiddleware(process.env.JWT_SECRET || 'your-secret-key-change-in-production');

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
  authMiddleware,
  createAuthMiddleware,
  requirePermission,
  requireRole,
  tenantMiddleware,
};
