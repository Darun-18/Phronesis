import { Router } from 'express';
import { getHealth, getPlatformMeta } from '../controllers/systemController.js';

const router = Router();

router.get('/health', getHealth);
router.get('/meta', getPlatformMeta);

export default router;
