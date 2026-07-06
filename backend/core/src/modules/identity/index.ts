/**
 * Identity Module
 * Users, roles, permissions, RBAC
 */

import { Request, Response } from 'express';
import { getDB } from '../../shared/database';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { User, Role, Permission } from '../../shared/types';
import { invalidateAuthCache } from '../../shared/middleware/auth';
import { v4 as uuid } from 'uuid';

export class IdentityService {
  constructor(private jwtSecret: string) {}

  /**
   * Create user
   */
  async createUser(
    tenantId: string,
    email: string,
    password: string,
    name: string,
  ): Promise<User> {
    const db = getDB();
    const id = uuid();

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    const user: User = {
      id: id as any,
      tenantId,
      email,
      passwordHash,
      name,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Convert camelCase to snake_case for database insert
    await db('users').insert({
      id: user.id,
      tenant_id: user.tenantId,
      email: user.email,
      password_hash: user.passwordHash,
      name: user.name,
      is_active: user.isActive,
      created_at: user.createdAt,
      updated_at: user.updatedAt,
    });

    // Remove password hash from response
    const { passwordHash: _, ...userWithoutPassword } = user;
    return userWithoutPassword as any;
  }

  /**
   * Authenticate user
   */
  async authenticate(email: string, password: string): Promise<{ token: string; user: User } | null> {
    const db = getDB();
    const user = await db('users').where({ email }).first();

    if (!user || !user.is_active) return null;

    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) return null;

    // Get user roles
    const roles = await db('user_roles')
      .where({ user_id: user.id })
      .join('roles', 'user_roles.role_id', 'roles.id')
      .select('roles.*');

    // Get user permissions
    const permissions = await db('role_permissions')
      .whereIn('role_id', roles.map((r: any) => r.id))
      .join('permissions', 'role_permissions.permission_id', 'permissions.id')
      .select('permissions.*')
      .distinct('permissions.id');

    // Create token
    const token = jwt.sign(
      {
        userId: user.id,
        tenantId: user.tenant_id,
        email: user.email,
        roles: roles.map((r: any) => r.name),
        permissions: permissions.map((p: any) => p.name),
      },
      this.jwtSecret,
      { expiresIn: (process.env.JWT_EXPIRY || '24h') as any },
    );

    const { password_hash: _, ...userWithoutPassword } = user;
    return { token, user: userWithoutPassword };
  }

  /**
   * Create role
   */
  async createRole(tenantId: string, name: string, description: string): Promise<Role> {
    const db = getDB();
    const id = uuid();

    const role: Role = {
      id: id as any,
      tenantId,
      name,
      description,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Convert camelCase to snake_case for database insert
    await db('roles').insert({
      id: role.id,
      tenant_id: role.tenantId,
      name: role.name,
      description: role.description,
      created_at: role.createdAt,
      updated_at: role.updatedAt,
    });
    return role;
  }

  /**
   * Assign role to user
   */
  async assignRoleToUser(tenantId: string, userId: string, roleId: string): Promise<void> {
    const db = getDB();
    const existing = await db('user_roles').where({ user_id: userId, role_id: roleId }).first();

    if (!existing) {
      await db('user_roles').insert({
        id: uuid(),
        user_id: userId,
        role_id: roleId,
        tenant_id: tenantId,
      });
      invalidateAuthCache(userId);
    }
  }

  /**
   * Create permission
   */
  async createPermission(tenantId: string, name: string, description: string): Promise<Permission> {
    const db = getDB();
    const id = uuid();

    const permission: Permission = {
      id: id as any,
      tenantId,
      name,
      description,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Convert camelCase to snake_case for database insert
    await db('permissions').insert({
      id: permission.id,
      tenant_id: permission.tenantId,
      name: permission.name,
      description: permission.description,
      created_at: permission.createdAt,
      updated_at: permission.updatedAt,
    });
    return permission;
  }

  /**
   * Assign permission to role
   */
  async assignPermissionToRole(roleId: string, permissionId: string): Promise<void> {
    const db = getDB();
    const existing = await db('role_permissions')
      .where({ role_id: roleId, permission_id: permissionId })
      .first();

    if (!existing) {
      await db('role_permissions').insert({
        id: uuid(),
        role_id: roleId,
        permission_id: permissionId,
      });
    }
  }

  /**
   * Get user with roles and permissions
   */
  async getUser(userId: string): Promise<any> {
    const db = getDB();
    const user = await db('users').where({ id: userId }).first();

    if (!user) return null;

    const roles = await db('user_roles')
      .where({ user_id: userId })
      .join('roles', 'user_roles.role_id', 'roles.id')
      .select('roles.*');

    // DB row is snake_case — strip the actual password_hash column
    const { password_hash: _, ...userWithoutPassword } = user;

    return { ...userWithoutPassword, roles };
  }
}

// API Routes
export function createIdentityRoutes(identityService: IdentityService) {
  return {
    // POST /identity/register — creates a NEW tenant. The tenant id is
    // generated server-side; accepting it from the request body would let
    // anyone register themselves into an existing tenant.
    register: async (req: Request, res: Response) => {
      try {
        const { email, password, name } = req.body;

        if (!email || !password || !name) {
          return res.status(400).json({ success: false, error: 'email, password and name are required' });
        }
        if (typeof password !== 'string' || password.length < 8) {
          return res.status(400).json({ success: false, error: 'Password must be at least 8 characters' });
        }

        const tenantId = uuid();
        const user = await identityService.createUser(tenantId, email, password, name);
        res.json({ success: true, data: user });
      } catch (error: any) {
        res.status(400).json({ success: false, error: error.message });
      }
    },

    // POST /identity/users — invite/create a user in the caller's tenant
    createUser: async (req: Request, res: Response) => {
      try {
        const { email, password, name } = req.body;

        if (!email || !password || !name) {
          return res.status(400).json({ success: false, error: 'email, password and name are required' });
        }
        if (typeof password !== 'string' || password.length < 8) {
          return res.status(400).json({ success: false, error: 'Password must be at least 8 characters' });
        }

        const user = await identityService.createUser(req.context!.tenantId, email, password, name);
        res.json({ success: true, data: user });
      } catch (error: any) {
        res.status(400).json({ success: false, error: error.message });
      }
    },

    // POST /identity/login
    login: async (req: Request, res: Response) => {
      try {
        const { email, password } = req.body;
        const result = await identityService.authenticate(email, password);

        if (!result) {
          return res.status(401).json({ success: false, error: 'Invalid credentials' });
        }

        res.json({ success: true, data: result });
      } catch (error: any) {
        res.status(400).json({ success: false, error: error.message });
      }
    },

    // POST /identity/roles
    createRole: async (req: Request, res: Response) => {
      const { name, description } = req.body;
      const role = await identityService.createRole(req.context!.tenantId, name, description);
      res.json({ success: true, data: role });
    },

    // POST /identity/users/:userId/roles/:roleId
    assignRole: async (req: Request, res: Response) => {
      await identityService.assignRoleToUser(
        req.context!.tenantId,
        req.params.userId,
        req.params.roleId,
      );
      res.json({ success: true, message: 'Role assigned' });
    },
  };
}

export default IdentityService;
