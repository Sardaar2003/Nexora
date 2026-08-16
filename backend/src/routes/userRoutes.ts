import { Router } from 'express';
import { UserController } from '../controllers/userController.js';
import { authenticateToken } from '../middleware/auth.js';
import { hasPermission } from '../middleware/rbac.js';

const router = Router();

router.use(authenticateToken);
router.use(hasPermission('users:manage'));

router.get('/', UserController.listUsers);
router.post('/', UserController.createUser);
router.patch('/:id/status', UserController.updateStatus);
router.patch('/:id/role', UserController.updateRole);
router.delete('/:id', UserController.deleteUser);

export default router;
