import { Router } from 'express';
import {
  createFolder,
  deleteFolder,
  listFolders,
  renameFolder,
} from '../controllers/folderController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validate.js';
import { createFolderSchema, renameFolderSchema } from '../validators/resourceValidators.js';

const router = Router();

router.use(requireAuth);
router.post('/', validateBody(createFolderSchema), createFolder);
router.get('/', listFolders);
router.patch('/:id', validateBody(renameFolderSchema), renameFolder);
router.delete('/:id', deleteFolder);

export default router;
