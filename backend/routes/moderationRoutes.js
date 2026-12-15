import { Router } from 'express';
import {
  listReports,
  resolveReport,
  updateResourceModerationStatus,
} from '../controllers/moderationController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth, requireRole('MODERATOR', 'COLLEGE_ADMIN', 'SUPER_ADMIN'));
router.get('/reports', listReports);
router.patch('/reports/:id', resolveReport);
router.patch('/resources/:id/status', updateResourceModerationStatus);

export default router;
