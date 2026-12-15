import express, { Router } from 'express';
import {
  accessByShareToken,
  addPageBookmark,
  completeNewVersion,
  completeUpload,
  createShareLink,
  deletePageBookmark,
  deleteResource,
  getResourceDetails,
  initUpload,
  listMyResources,
  listPageBookmarks,
  listSharedLibrary,
  localUpload,
  saveResource,
  streamResourceFile,
  toggleBookmark,
  unsaveResource,
  updateResource,
  updateVisibility,
  uploadNewVersion,
} from '../controllers/resourceController.js';
import {
  addComment,
  listComments,
  rateResource,
  reportResource,
} from '../controllers/collaborationController.js';
import { authenticateOptional, requireAuth } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validate.js';
import {
  commentSchema,
  initUploadSchema,
  pageBookmarkSchema,
  ratingSchema,
  reportSchema,
  updateResourceSchema,
  visibilitySchema,
} from '../validators/resourceValidators.js';

const router = Router();

router.post('/upload', requireAuth, validateBody(initUploadSchema), initUpload);
router.put(
  '/local-upload/:id',
  requireAuth,
  express.raw({ type: '*/*', limit: '55mb' }),
  localUpload
);
router.post('/:id/complete', requireAuth, completeUpload);

router.get('/mine', requireAuth, listMyResources);
router.get('/shared', authenticateOptional, listSharedLibrary);
router.get('/share/:token', authenticateOptional, accessByShareToken);

router.get('/:id', authenticateOptional, getResourceDetails);
router.get('/:id/file', authenticateOptional, streamResourceFile);
router.patch('/:id', requireAuth, validateBody(updateResourceSchema), updateResource);
router.delete('/:id', requireAuth, deleteResource);

router.patch('/:id/visibility', requireAuth, validateBody(visibilitySchema), updateVisibility);
router.post('/:id/versions', requireAuth, uploadNewVersion);
router.post('/:id/versions/complete', requireAuth, completeNewVersion);
router.post('/:id/save', requireAuth, saveResource);
router.delete('/:id/save', requireAuth, unsaveResource);
router.post('/:id/share-links', requireAuth, createShareLink);

router.post('/:id/bookmark', requireAuth, toggleBookmark);
router.get('/:id/page-bookmarks', requireAuth, listPageBookmarks);
router.post('/:id/page-bookmarks', requireAuth, validateBody(pageBookmarkSchema), addPageBookmark);
router.delete('/:id/page-bookmarks/:bookmarkId', requireAuth, deletePageBookmark);

router.get('/:id/comments', authenticateOptional, listComments);
router.post('/:id/comments', requireAuth, validateBody(commentSchema), addComment);
router.post('/:id/rate', requireAuth, validateBody(ratingSchema), rateResource);
router.post('/:id/report', requireAuth, validateBody(reportSchema), reportResource);

export default router;
