import { Router } from 'express';
import {
  createCollege,
  createDepartment,
  createSubject,
  createSubjectUnit,
  getPlatformStats,
  listSettings,
  listUsers,
  updateSetting,
  updateUserRoleOrStatus,
  upsertPlan,
} from '../controllers/adminController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth, requireRole('SUPER_ADMIN', 'COLLEGE_ADMIN'));
router.get('/stats', getPlatformStats);
router.get('/users', requireRole('SUPER_ADMIN'), listUsers);
router.patch('/users/:id', requireRole('SUPER_ADMIN'), updateUserRoleOrStatus);
router.post('/colleges', requireRole('SUPER_ADMIN'), createCollege);
router.post('/departments', createDepartment);
router.post('/subjects', createSubject);
router.post('/units', createSubjectUnit);
router.post('/plans', requireRole('SUPER_ADMIN'), upsertPlan);
router.get('/settings', requireRole('SUPER_ADMIN'), listSettings);
router.patch('/settings', requireRole('SUPER_ADMIN'), updateSetting);

export default router;
