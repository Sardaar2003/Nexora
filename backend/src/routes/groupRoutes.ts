import { Router } from 'express';
import { GroupController } from '../controllers/groupController.js';
import { authenticateToken } from '../middleware/auth.js';
import { hasPermission } from '../middleware/rbac.js';

const router = Router();

// Public route for member registration group selection
router.get('/public', GroupController.listPublicGroups);

// Protected routes
router.use(authenticateToken);

router.get('/', GroupController.listGroups);
router.post('/', hasPermission('groups:manage'), GroupController.createGroup);
router.patch('/:id/manager', hasPermission('groups:manage'), GroupController.assignManager);
router.post('/:id/members', hasPermission('groups:manage'), GroupController.addMember);
router.delete('/:id/members', hasPermission('groups:manage'), GroupController.removeMember);
router.delete('/:id', hasPermission('groups:manage'), GroupController.deleteGroup);

export default router;
