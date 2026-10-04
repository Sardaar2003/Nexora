import { Router } from 'express';
import { AnalyticsController } from '../controllers/analyticsController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.use(authenticateToken);
router.get('/dashboard', AnalyticsController.getDashboard);
router.get('/failure-analysis', AnalyticsController.getFailureAnalysis);

export default router;
