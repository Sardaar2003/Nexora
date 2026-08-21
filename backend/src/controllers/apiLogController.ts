import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { ApiLog } from '../models/ApiLog.js';

export class ApiLogController {
  static async listLogs(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const page = Math.max(1, parseInt(req.query.page as string || '1', 10));
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string || '15', 10)));
      const skip = (page - 1) * limit;

      const filter: Record<string, any> = {};
      if (req.query.orderId) filter.orderId = req.query.orderId;
      if (req.query.serviceName) filter.serviceName = req.query.serviceName;
      if (req.query.status) {
        const statusCode = parseInt(req.query.status as string, 10);
        if (!isNaN(statusCode)) filter.httpStatus = statusCode;
      }

      const [logs, total] = await Promise.all([
        ApiLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        ApiLog.countDocuments(filter),
      ]);

      return res.status(200).json({
        success: true,
        data: {
          logs,
          pagination: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }

  static async getLogDetails(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const log = await ApiLog.findById(id);
      if (!log) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'API Log not found.' } });
      }

      return res.status(200).json({
        success: true,
        data: log,
      });
    } catch (error) {
      next(error);
    }
  }

  static async purgeAllLogs(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      if (req.user?.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          error: { code: 'FORBIDDEN', message: 'Access denied: Only Administrators are authorized to purge API security logs.' }
        });
      }

      const count = await ApiLog.countDocuments({});

      console.warn('\n==================================================');
      console.warn('💥 [ALL API LOGS PURGED FROM DATABASE]');
      console.warn('Total Deleted Logs:', count);
      console.warn('Purged By Admin:', `${req.user.firstName} ${req.user.lastName} (${req.user.email})`);
      console.warn('Action: All API security logs permanently deleted from MongoDB.');
      console.warn('==================================================\n');

      await ApiLog.deleteMany({});

      return res.status(200).json({
        success: true,
        data: { deletedCount: count, message: `Successfully purged ${count} API security log records from database.` },
      });
    } catch (error) {
      next(error);
    }
  }
}
