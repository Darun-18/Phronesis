import { Router } from 'express';
import {
  analysePyp,
  askPdf,
  generateFlashcards,
  generateQuiz,
  getAiUsage,
  listFlashcards,
  summarisePdf,
  toggleFlashcardMastered,
} from '../controllers/aiController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);
router.post('/ask', askPdf);
router.post('/summarise', summarisePdf);
router.post('/generate-quiz', generateQuiz);
router.post('/generate-flashcards', generateFlashcards);
router.post('/analyse-pyp', analysePyp);
router.get('/usage', getAiUsage);
router.get('/flashcards', listFlashcards);
router.patch('/flashcards/:id/mastered', toggleFlashcardMastered);

export default router;
