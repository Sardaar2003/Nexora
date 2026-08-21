import { Router } from 'express';
import { OrderController } from '../controllers/orderController.js';
import { authenticateToken } from '../middleware/auth.js';
import { hasPermission } from '../middleware/rbac.js';

const router = Router();

router.use(authenticateToken);

router.get('/types', OrderController.listOrderTypes);
router.get('/export/csv', OrderController.exportOrdersCsv);
router.post('/', hasPermission('orders:create'), OrderController.submitOrder);
router.get('/', OrderController.listOrders);
router.get('/:id', OrderController.getOrderDetails);
router.delete('/purge-all', hasPermission('orders:delete'), OrderController.purgeAllOrders);
router.delete('/:id', hasPermission('orders:delete'), OrderController.deleteOrder);
router.post('/:id/retry', hasPermission('orders:retry'), OrderController.retryOrder);
router.get('/:id/unmask', hasPermission('sensitive:view_original'), OrderController.viewUnmaskedPayload);

export default router;
