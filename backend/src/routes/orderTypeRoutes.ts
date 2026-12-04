import { Router } from 'express';
import { OrderTypeController } from '../controllers/orderTypeController.js';
import { authenticateToken } from '../middleware/auth.js';
import { hasPermission } from '../middleware/rbac.js';

const router = Router();

router.use(authenticateToken);

router.get('/', OrderTypeController.listOrderTypes);
router.patch('/:typeId/fields', hasPermission('orders:manage'), OrderTypeController.updateFieldStatus);

export default router;
