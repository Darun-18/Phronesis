import { Router } from 'express';
import {
  deleteAccount,
  getDashboardSummary,
  getUserProfile,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateProfile,
} from '../controllers/userController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validate.js';
import { updateProfileSchema } from '../validators/authValidators.js';

const router = Router();

router.use(requireAuth);
router.get('/me', getUserProfile);
router.patch('/profile', validateBody(updateProfileSchema), updateProfile);
router.get('/dashboard', getDashboardSummary);
router.delete('/me', deleteAccount);
router.get('/notifications', listNotifications);
router.patch('/notifications/read-all', markAllNotificationsRead);
router.patch('/notifications/:id/read', markNotificationRead);

export default router;
