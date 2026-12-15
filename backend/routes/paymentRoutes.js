import express, { Router } from 'express';
import {
  createCheckoutOrder,
  getPaymentHistory,
  handleRazorpayWebhook,
  verifyPayment,
} from '../controllers/subscriptionController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/webhook', express.raw({ type: 'application/json' }), handleRazorpayWebhook);
router.post('/checkout', requireAuth, createCheckoutOrder);
router.post('/verify', requireAuth, verifyPayment);
router.get('/history', requireAuth, getPaymentHistory);

export default router;
