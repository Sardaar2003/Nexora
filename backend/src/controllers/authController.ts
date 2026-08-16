import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/authService.js';
import { loginSchema, registerSchema } from '../validators/authSchema.js';
import { logAuditEvent } from '../middleware/auditLogger.js';
import { AuthRequest } from '../middleware/auth.js';

export class AuthController {
  static async login(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password } = loginSchema.parse(req.body);
      const result = await AuthService.login(email, password);

      // Audit Log
      await logAuditEvent(
        { user: result.user as any, ip: req.ip, socket: req.socket, get: (h: string) => req.get(h) } as any,
        'USER_LOGIN',
        'User',
        String(result.user.id),
        'SUCCESS'
      );

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async register(req: Request, res: Response, next: NextFunction) {
    try {
      const validData = registerSchema.parse(req.body);
      const result = await AuthService.register(validData);

      await logAuditEvent(
        { user: result.user as any, ip: req.ip, socket: req.socket, get: (h: string) => req.get(h) } as any,
        'USER_REGISTER',
        'User',
        String(result.user.id),
        'SUCCESS'
      );

      return res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getProfile(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      return res.status(200).json({
        success: true,
        data: {
          user: req.user,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  static async logout(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      if (req.user) {
        await logAuditEvent(req, 'USER_LOGOUT', 'User', String(req.user._id));
      }
      return res.status(200).json({
        success: true,
        message: 'Successfully logged out.',
      });
    } catch (error) {
      next(error);
    }
  }
}
