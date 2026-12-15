import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { verifyHmacSha256 } from '../utils/crypto.js';

export const listPlans = asyncHandler(async (_req, res) => {
  const plans = await prisma.plan.findMany({
    where: { isActive: true },
    orderBy: { priceInr: 'asc' },
  });
  res.json({ success: true, data: { plans } });
});

export const getMySubscription = asyncHandler(async (req, res) => {
  const subscription = await prisma.subscription.findFirst({
    where: { userId: req.user.id, status: 'ACTIVE' },
    include: { plan: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json({
    success: true,
    data: {
      subscription,
      aiCredits: req.user.aiCredits,
    },
  });
});

export const createCheckoutOrder = asyncHandler(async (req, res) => {
  const planId = Number.parseInt(req.body.planId, 10);
  const plan = await prisma.plan.findUnique({ where: { id: planId } });
  if (!plan || !plan.isActive) {
    throw new AppError('Subscription plan not found', 404, 'PLAN_NOT_FOUND');
  }
  if (plan.priceInr <= 0) {
    throw new AppError('Free plan does not require checkout', 400, 'FREE_PLAN');
  }

  if (!env.razorpayKeyId || !env.razorpayKeySecret) {
    throw new AppError(
      'Razorpay test credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured in backend/.env',
      503,
      'PAYMENT_CONFIG_MISSING'
    );
  }

  const amountPaise = plan.priceInr * 100;
  const authHeader = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');

  const rpResponse = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${authHeader}`,
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: `scn_${req.user.id}_${Date.now()}`,
      notes: {
        userId: String(req.user.id),
        planId: String(plan.id),
      },
    }),
  });

  const rpOrder = await rpResponse.json();
  if (!rpResponse.ok || !rpOrder.id) {
    throw new AppError(
      rpOrder?.error?.description || 'Failed to create Razorpay order',
      502,
      'RAZORPAY_ORDER_FAILED'
    );
  }

  const transaction = await prisma.paymentTransaction.create({
    data: {
      userId: req.user.id,
      planId: plan.id,
      razorpayOrderId: rpOrder.id,
      amountInr: plan.priceInr,
      currency: 'INR',
      status: 'CREATED',
    },
  });

  res.status(201).json({
    success: true,
    data: {
      orderId: rpOrder.id,
      amountPaise,
      currency: 'INR',
      keyId: env.razorpayKeyId,
      plan,
      transactionId: transaction.id,
    },
  });
});

export const activatePlanForPayment = async ({ orderId, paymentId }) => {
  const txRecord = await prisma.paymentTransaction.findUnique({
    where: { razorpayOrderId: orderId },
    include: { plan: true },
  });
  if (!txRecord) {
    throw new AppError('Payment transaction not found', 404, 'PAYMENT_NOT_FOUND');
  }
  if (txRecord.status === 'CAPTURED') {
    return txRecord;
  }

  const endDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  return prisma.$transaction(async (tx) => {
    const updatedTx = await tx.paymentTransaction.update({
      where: { id: txRecord.id },
      data: { status: 'CAPTURED', razorpayPaymentId: paymentId },
    });

    await tx.subscription.updateMany({
      where: { userId: txRecord.userId, status: 'ACTIVE' },
      data: { status: 'EXPIRED' },
    });

    await tx.subscription.create({
      data: {
        userId: txRecord.userId,
        planId: txRecord.planId,
        status: 'ACTIVE',
        startDate: new Date(),
        endDate,
        paymentReference: paymentId,
      },
    });

    const updatedUser = await tx.user.update({
      where: { id: txRecord.userId },
      data: { aiCredits: { increment: txRecord.plan.monthlyCredits } },
      select: { aiCredits: true },
    });

    await tx.aiCreditTransaction.create({
      data: {
        userId: txRecord.userId,
        delta: txRecord.plan.monthlyCredits,
        balanceAfter: updatedUser.aiCredits,
        reason: `Plan activation: ${txRecord.plan.name}`,
        referenceId: paymentId,
      },
    });

    await tx.notification.create({
      data: {
        userId: txRecord.userId,
        type: 'SUBSCRIPTION_ACTIVATED',
        title: `${txRecord.plan.name} Activated`,
        message: `Your ${txRecord.plan.name} subscription is active and ${txRecord.plan.monthlyCredits} AI credits were added.`,
        link: '/subscription',
      },
    });

    return updatedTx;
  });
};

export const verifyPayment = asyncHandler(async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    throw new AppError('Missing Razorpay verification parameters', 400, 'VALIDATION_ERROR');
  }
  if (!env.razorpayKeySecret) {
    throw new AppError('Razorpay key secret is not configured', 503, 'PAYMENT_CONFIG_MISSING');
  }

  const isValid = verifyHmacSha256(
    `${razorpay_order_id}|${razorpay_payment_id}`,
    razorpay_signature,
    env.razorpayKeySecret
  );
  if (!isValid) {
    throw new AppError('Invalid Razorpay payment signature', 400, 'INVALID_SIGNATURE');
  }

  const verifiedTx = await activatePlanForPayment({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
  });

  res.json({
    success: true,
    data: { transaction: verifiedTx },
    message: 'Payment verified and subscription activated',
  });
});

export const handleRazorpayWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  if (!env.razorpayWebhookSecret) {
    throw new AppError('Razorpay webhook secret not configured', 503, 'WEBHOOK_CONFIG_MISSING');
  }
  const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);
  const valid = verifyHmacSha256(rawBody, String(signature || ''), env.razorpayWebhookSecret);
  if (!valid) {
    throw new AppError('Invalid webhook signature', 401, 'INVALID_WEBHOOK_SIGNATURE');
  }

  const event = Buffer.isBuffer(req.body) ? JSON.parse(rawBody) : req.body;
  if (event.event === 'payment.captured') {
    const entity = event.payload?.payment?.entity;
    if (entity?.order_id && entity?.id) {
      await activatePlanForPayment({ orderId: entity.order_id, paymentId: entity.id }).catch(
        () => {}
      );
    }
  } else if (event.event === 'payment.failed') {
    const entity = event.payload?.payment?.entity;
    if (entity?.order_id) {
      await prisma.paymentTransaction.updateMany({
        where: { razorpayOrderId: entity.order_id, status: 'CREATED' },
        data: { status: 'FAILED', razorpayPaymentId: entity.id || null },
      });
    }
  }

  res.json({ received: true });
});

export const getPaymentHistory = asyncHandler(async (req, res) => {
  const payments = await prisma.paymentTransaction.findMany({
    where: { userId: req.user.id },
    include: { plan: { select: { name: true, slug: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ success: true, data: { payments } });
});
