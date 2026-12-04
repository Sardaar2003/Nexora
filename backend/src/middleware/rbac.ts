import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth.js';

export type Permission =
  | 'dashboard:view:all'
  | 'dashboard:view:group'
  | 'dashboard:view:self'
  | 'analytics:view'
  | 'orders:create'
  | 'orders:view:all'
  | 'orders:view:group'
  | 'orders:view:self'
  | 'orders:retry'
  | 'orders:delete'
  | 'orders:manage'
  | 'users:manage'
  | 'groups:manage'
  | 'api_logs:view'
  | 'sensitive:view_original';

const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  ADMIN: [
    'dashboard:view:all',
    'dashboard:view:group',
    'dashboard:view:self',
    'analytics:view',
    'orders:create',
    'orders:view:all',
    'orders:view:group',
    'orders:view:self',
    'orders:retry',
    'orders:delete',
    'orders:manage',
    'users:manage',
    'groups:manage',
    'api_logs:view',
    'sensitive:view_original',
  ],
  MANAGER: [
    'dashboard:view:group',
    'dashboard:view:self',
    'orders:create',
    'orders:view:group',
    'orders:view:self',
    'orders:retry',
    'api_logs:view',
  ],
  USER: [
    'dashboard:view:self',
    'orders:create',
    'orders:view:self',
  ],
};

export function hasPermission(permission: Permission) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
      });
    }

    const userRole = req.user.role || 'USER';
    const permissions = ROLE_PERMISSIONS[userRole] || [];

    if (!permissions.includes(permission)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Access denied. Role ${userRole} lacks permission '${permission}'.`,
        },
      });
    }

    next();
  };
}
