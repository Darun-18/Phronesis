import { Router } from 'express';
import { getMySubscription, listPlans } from '../controllers/subscriptionController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/plans', listPlans);
router.get('/me', requireAuth, getMySubscription);

export default router;
