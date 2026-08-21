import { Router } from 'express';
import { ApiLogController } from '../controllers/apiLogController.js';
import { authenticateToken } from '../middleware/auth.js';
import { hasPermission } from '../middleware/rbac.js';

const router = Router();

router.use(authenticateToken);
router.use(hasPermission('api_logs:view'));

router.get('/', ApiLogController.listLogs);
router.delete('/purge-all', ApiLogController.purgeAllLogs);
router.get('/:id', ApiLogController.getLogDetails);

export default router;
