import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { verifyHmacSha256 } from '../utils/crypto.js';

// =====================================================
// HELPERS
// =====================================================

const getRazorpayAuthHeader = () => {
  if (!env.razorpayKeyId || !env.razorpayKeySecret) {
    throw new AppError(
      'Razorpay credentials are not configured',
      503,
      'PAYMENT_CONFIG_MISSING'
    );
  }

  return `Basic ${Buffer.from(
    `${env.razorpayKeyId}:${env.razorpayKeySecret}`
  ).toString('base64')}`;
};

const getRazorpayPayment = async (paymentId) => {
  const response = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      method: 'GET',
      headers: {
        Authorization: getRazorpayAuthHeader(),
      },
    }
  );

  const payment = await response.json();

  if (!response.ok || !payment.id) {
    throw new AppError(
      payment?.error?.description || 'Unable to verify payment with Razorpay',
      502,
      'RAZORPAY_PAYMENT_LOOKUP_FAILED'
    );
  }

  return payment;
};

const validatePaymentDetails = (payment, transaction) => {
  if (payment.order_id !== transaction.razorpayOrderId) {
    throw new AppError(
      'Payment does not belong to this order',
      400,
      'ORDER_MISMATCH'
    );
  }

  if (payment.amount !== transaction.amountInr * 100) {
    throw new AppError(
      'Payment amount does not match the order',
      400,
      'AMOUNT_MISMATCH'
    );
  }

  if (payment.currency !== transaction.currency) {
    throw new AppError(
      'Payment currency does not match the order',
      400,
      'CURRENCY_MISMATCH'
    );
  }

  if (payment.status !== 'captured') {
    throw new AppError(
      'Payment has not been captured by Razorpay',
      400,
      'PAYMENT_NOT_CAPTURED'
    );
  }
};

// =====================================================
// LIST AVAILABLE CREDIT PACKAGES
// =====================================================

export const listPlans = asyncHandler(async (_req, res) => {
  const plans = await prisma.plan.findMany({
    where: {
      isActive: true,
    },
    orderBy: {
      priceInr: 'asc',
    },
  });

  res.json({
    success: true,
    data: {
      plans,
    },
  });
});

// =====================================================
// GET USER CREDIT BALANCE
// =====================================================

export const getMySubscription = asyncHandler(async (req, res) => {
  // Legacy endpoint retained for frontend compatibility.
  // Purchases no longer create or renew subscriptions.

  res.json({
    success: true,
    data: {
      subscription: null,
      aiCredits: req.user.aiCredits,
    },
  });
});

// =====================================================
// CREATE RAZORPAY CHECKOUT ORDER
// =====================================================

export const createCheckoutOrder = asyncHandler(async (req, res) => {
  const planId = Number.parseInt(req.body.planId, 10);

  if (!Number.isInteger(planId) || planId <= 0) {
    throw new AppError(
      'Invalid credit package',
      400,
      'INVALID_PLAN'
    );
  }

  const plan = await prisma.plan.findUnique({
    where: {
      id: planId,
    },
  });

  if (!plan || !plan.isActive) {
    throw new AppError(
      'Credit package not found',
      404,
      'PLAN_NOT_FOUND'
    );
  }

  if (plan.priceInr <= 0) {
    throw new AppError(
      'Free credits are provided during registration',
      400,
      'FREE_PLAN'
    );
  }

  if (!plan.credits || plan.credits <= 0) {
    throw new AppError(
      'This package does not contain valid AI credits',
      400,
      'INVALID_CREDIT_PACKAGE'
    );
  }

  const amountPaise = plan.priceInr * 100;

  const receipt = `phronesis_${req.user.id}_${Date.now()}`;

  const rpResponse = await fetch(
    'https://api.razorpay.com/v1/orders',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: getRazorpayAuthHeader(),
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt,
        notes: {
          userId: String(req.user.id),
          planId: String(plan.id),
          credits: String(plan.credits),
        },
      }),
    }
  );

  const rpOrder = await rpResponse.json();

  if (!rpResponse.ok || !rpOrder.id) {
    throw new AppError(
      rpOrder?.error?.description || 'Failed to create Razorpay order',
      502,
      'RAZORPAY_ORDER_FAILED'
    );
  }

  // Save the order in our database.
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
      plan: {
        id: plan.id,
        name: plan.name,
        slug: plan.slug,
        priceInr: plan.priceInr,
        credits: plan.credits,
      },
      transactionId: transaction.id,
    },
  });
});

// =====================================================
// ALLOCATE CREDITS AFTER SUCCESSFUL PAYMENT
// =====================================================

export const activatePlanForPayment = async ({
  orderId,
  paymentId,
}) => {
  if (!orderId || !paymentId) {
    throw new AppError(
      'Order ID and payment ID are required',
      400,
      'PAYMENT_DETAILS_REQUIRED'
    );
  }

  return prisma.$transaction(
    async (tx) => {
      const transaction = await tx.paymentTransaction.findUnique({
        where: {
          razorpayOrderId: orderId,
        },
        include: {
          plan: true,
        },
      });

      if (!transaction) {
        throw new AppError(
          'Payment transaction not found',
          404,
          'PAYMENT_NOT_FOUND'
        );
      }

      // Already processed: never allocate credits twice.
      if (transaction.status === 'CAPTURED') {
        if (transaction.razorpayPaymentId !== paymentId) {
          throw new AppError(
            'This order has already been processed with another payment',
            409,
            'PAYMENT_ALREADY_PROCESSED'
          );
        }

        return transaction;
      }

      if (transaction.status !== 'CREATED') {
        throw new AppError(
          'This payment transaction cannot be activated',
          409,
          'INVALID_PAYMENT_STATUS'
        );
      }

      const credits = transaction.plan.credits;

      if (!credits || credits <= 0) {
        throw new AppError(
          'Invalid credit package allocation',
          400,
          'INVALID_CREDIT_PACKAGE'
        );
      }

      // Atomic status transition.
      // Only one concurrent request can change CREATED to CAPTURED.
      const statusUpdate = await tx.paymentTransaction.updateMany({
        where: {
          id: transaction.id,
          status: 'CREATED',
        },
        data: {
          status: 'CAPTURED',
          razorpayPaymentId: paymentId,
        },
      });

      if (statusUpdate.count !== 1) {
        const latest = await tx.paymentTransaction.findUnique({
          where: {
            id: transaction.id,
          },
        });

        if (
          latest?.status === 'CAPTURED' &&
          latest.razorpayPaymentId === paymentId
        ) {
          return latest;
        }

        throw new AppError(
          'Payment transaction was already processed',
          409,
          'PAYMENT_ALREADY_PROCESSED'
        );
      }

      // Add purchased credits.
      const updatedUser = await tx.user.update({
        where: {
          id: transaction.userId,
        },
        data: {
          aiCredits: {
            increment: credits,
          },
        },
        select: {
          aiCredits: true,
        },
      });

      // Record the credit allocation in the ledger.
      await tx.aiCreditTransaction.create({
        data: {
          userId: transaction.userId,
          delta: credits,
          balanceAfter: updatedUser.aiCredits,
          reason: `Credit package purchase: ${transaction.plan.name}`,
          referenceId: paymentId,
        },
      });

      // Notify the user.
      await tx.notification.create({
        data: {
          userId: transaction.userId,
          type: 'SUBSCRIPTION_ACTIVATED',
          title: 'AI Credits Added',
          message: `${credits} AI credits have been added to your account through the ${transaction.plan.name} package.`,
          link: '/subscription',
        },
      });

      return tx.paymentTransaction.findUnique({
        where: {
          id: transaction.id,
        },
        include: {
          plan: true,
        },
      });
    },
    {
      isolationLevel: 'ReadCommitted',
    }
  );
};

// =====================================================
// VERIFY RAZORPAY PAYMENT
// =====================================================

export const verifyPayment = asyncHandler(async (req, res) => {
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = req.body;

  if (
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    throw new AppError(
      'Missing Razorpay verification parameters',
      400,
      'VALIDATION_ERROR'
    );
  }

  if (!env.razorpayKeySecret) {
    throw new AppError(
      'Razorpay key secret is not configured',
      503,
      'PAYMENT_CONFIG_MISSING'
    );
  }

  // Confirm the order belongs to the logged-in user.
  const transaction = await prisma.paymentTransaction.findUnique({
    where: {
      razorpayOrderId: razorpay_order_id,
    },
    include: {
      plan: true,
    },
  });

  if (!transaction || transaction.userId !== req.user.id) {
    throw new AppError(
      'Payment order not found for this user',
      404,
      'PAYMENT_NOT_FOUND'
    );
  }

  // Verify Razorpay checkout signature.
  const isValid = verifyHmacSha256(
    `${razorpay_order_id}|${razorpay_payment_id}`,
    razorpay_signature,
    env.razorpayKeySecret
  );

  if (!isValid) {
    throw new AppError(
      'Invalid Razorpay payment signature',
      400,
      'INVALID_SIGNATURE'
    );
  }

  // Confirm the payment details directly with Razorpay.
  const razorpayPayment = await getRazorpayPayment(
    razorpay_payment_id
  );

  validatePaymentDetails(razorpayPayment, transaction);

  const verifiedTransaction = await activatePlanForPayment({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
  });

  res.json({
    success: true,
    data: {
      transaction: verifiedTransaction,
      creditsAdded: transaction.plan.credits,
    },
    message: `${transaction.plan.credits} AI credits added successfully.`,
  });
});

// =====================================================
// RAZORPAY WEBHOOK
// =====================================================

export const handleRazorpayWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];

  if (!env.razorpayWebhookSecret) {
    throw new AppError(
      'Razorpay webhook secret is not configured',
      503,
      'WEBHOOK_CONFIG_MISSING'
    );
  }

  if (!signature) {
    throw new AppError(
      'Webhook signature is missing',
      401,
      'INVALID_WEBHOOK_SIGNATURE'
    );
  }

  const rawBody = Buffer.isBuffer(req.body)
    ? req.body.toString('utf8')
    : JSON.stringify(req.body);

  const valid = verifyHmacSha256(
    rawBody,
    String(signature),
    env.razorpayWebhookSecret
  );

  if (!valid) {
    throw new AppError(
      'Invalid webhook signature',
      401,
      'INVALID_WEBHOOK_SIGNATURE'
    );
  }

  let event;

  try {
    event = JSON.parse(rawBody);
  } catch {
    throw new AppError(
      'Invalid webhook JSON payload',
      400,
      'INVALID_WEBHOOK_PAYLOAD'
    );
  }

  // Handle successful payment.
  if (event.event === 'payment.captured') {
    const entity = event.payload?.payment?.entity;

    if (entity?.order_id && entity?.id) {
      const transaction = await prisma.paymentTransaction.findUnique({
        where: {
          razorpayOrderId: entity.order_id,
        },
        include: {
          plan: true,
        },
      });

      if (transaction) {
        if (
          entity.amount !== transaction.amountInr * 100 ||
          entity.currency !== transaction.currency
        ) {
          throw new AppError(
            'Webhook payment amount or currency mismatch',
            400,
            'WEBHOOK_PAYMENT_MISMATCH'
          );
        }

        await activatePlanForPayment({
          orderId: entity.order_id,
          paymentId: entity.id,
        });
      }
    }
  }

  // Handle failed payment.
  else if (event.event === 'payment.failed') {
    const entity = event.payload?.payment?.entity;

    if (entity?.order_id) {
      await prisma.paymentTransaction.updateMany({
        where: {
          razorpayOrderId: entity.order_id,
          status: 'CREATED',
        },
        data: {
          status: 'FAILED',
          razorpayPaymentId: entity.id || null,
        },
      });
    }
  }

  res.json({
    received: true,
  });
});

// =====================================================
// PAYMENT HISTORY
// =====================================================

export const getPaymentHistory = asyncHandler(async (req, res) => {
  const payments = await prisma.paymentTransaction.findMany({
    where: {
      userId: req.user.id,
    },
    include: {
      plan: {
        select: {
          name: true,
          slug: true,
          credits: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  const creditTransactions = await prisma.aiCreditTransaction.findMany({
    where: {
      userId: req.user.id,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  res.json({
    success: true,
    data: {
      payments,
      creditTransactions,
    },
  });
});