import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { UserService } from '../services/userService.js';
import { logAuditEvent } from '../middleware/auditLogger.js';

export class UserController {
  static async listUsers(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { search, role, status, groupId, page, limit } = req.query;
      const result = await UserService.listUsers({
        search: search as string,
        role: role as string,
        status: status as string,
        groupId: groupId as string,
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
      });

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async createUser(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const newUser = await UserService.createUser(req.body);
      await logAuditEvent(req, 'USER_CREATED', 'User', String(newUser._id), 'SUCCESS', { email: newUser.email, role: newUser.role });

      return res.status(201).json({
        success: true,
        data: newUser,
      });
    } catch (error) {
      next(error);
    }
  }

  static async updateStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { status } = req.body;
      const updated = await UserService.updateUserStatus(id, status);

      await logAuditEvent(req, status === 'DISABLED' ? 'USER_DISABLED' : 'USER_ENABLED', 'User', id, 'SUCCESS', { status });

      return res.status(200).json({
        success: true,
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  }

  static async updateRole(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { role } = req.body;
      const updated = await UserService.updateUserRole(id, role);

      await logAuditEvent(req, 'ROLE_CHANGED', 'User', id, 'SUCCESS', { newRole: role });

      return res.status(200).json({
        success: true,
        data: updated,
      });
    } catch (error) {
      next(error);
    }
  }

  static async deleteUser(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const result = await UserService.deleteUser(id, String(req.user!._id));

      await logAuditEvent(req, 'USER_DELETED', 'User', id, 'SUCCESS');

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}
