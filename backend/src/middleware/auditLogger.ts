import { AuditLog } from '../models/AuditLog.js';
import { AuthRequest } from './auth.js';
import { logger } from '../utils/logger.js';

export async function logAuditEvent(
  req: AuthRequest,
  action: string,
  resourceType: string,
  resourceId?: string,
  result: 'SUCCESS' | 'FAILURE' = 'SUCCESS',
  metadata: Record<string, any> = {}
) {
  try {
    if (!req.user) return;

    const actorId = req.user._id || (req.user as any).id || null;
    const actorEmail = req.user.email || 'system@nexora.com';
    const actorRole = req.user.role || 'USER';

    await AuditLog.create({
      actorId,
      actorEmail,
      actorRole,
      action,
      resourceType,
      resourceId,
      ipAddress: req.ip || req.socket.remoteAddress,
      userAgent: req.get('User-Agent'),
      result,
      metadata,
    });
  } catch (error: any) {
    logger.error(`Failed to record audit log: ${error.message}`);
  }
}
