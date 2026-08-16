import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { User, IUser } from '../models/User.js';

export interface AuthRequest extends Request {
  user?: IUser;
  token?: string;
  requestId?: string;
}

export async function authenticateToken(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

    if (!token) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication token required.' }
      });
    }

    const decoded = jwt.verify(token, config.jwtSecret) as { userId: string; tokenVersion?: number };
    const user = await User.findById(decoded.userId).populate('groupIds');

    if (!user) {
      return res.status(401).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'Authenticated user no longer exists.' }
      });
    }

    if (user.status === 'DISABLED') {
      return res.status(403).json({
        success: false,
        error: { code: 'ACCOUNT_DISABLED', message: 'Your account has been disabled. Please contact administrator.' }
      });
    }

    if (user.status === 'PENDING_APPROVAL') {
      return res.status(403).json({
        success: false,
        error: { code: 'PENDING_APPROVAL', message: 'Your account is pending management approval.' }
      });
    }

    // Verify token version for single active session enforcement
    if (decoded.tokenVersion !== undefined && decoded.tokenVersion !== user.tokenVersion) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'SESSION_SUPERSEDED',
          message: 'Your session has ended because a new login was initiated on another page or device.'
        }
      });
    }

    req.user = user;
    req.token = token;
    next();
  } catch (error: any) {
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_TOKEN', message: 'Token is expired or invalid.' }
    });
  }
}
