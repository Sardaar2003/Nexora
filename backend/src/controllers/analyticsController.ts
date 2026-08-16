import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { AnalyticsService } from '../services/analyticsService.js';

export class AnalyticsController {
  static async getDashboard(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const days = req.query.days ? parseInt(req.query.days as string, 10) : 30;
      const metrics = await AnalyticsService.getDashboardMetrics(req.user!, days);
      return res.status(200).json({
        success: true,
        data: metrics,
      });
    } catch (error) {
      next(error);
    }
  }
}
