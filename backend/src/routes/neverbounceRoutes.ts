import { Router } from 'express';
import { verifyEmailHandler, getCreditsHandler } from '../controllers/neverbounceController.js';
import { authenticateToken } from '../middleware/auth.js';
import { hasPermission } from '../middleware/rbac.js';

const router = Router();

// Public / Form email validation endpoint (allows email testing during registration & order entry)
router.post('/verify', verifyEmailHandler);

// Admin-only endpoint to retrieve remaining NeverBounce API credits
router.get('/credits', authenticateToken, hasPermission('users:manage'), getCreditsHandler);

export default router;
