
import fs from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { canUserAccessResource } from '../services/accessService.js';

const DEFAULT_COSTS = {
  ASK_PDF: 1,
  SUMMARISE: 2,
  GENERATE_QUIZ: 3,
  GENERATE_FLASHCARDS: 2,
  PYP_ANALYSIS: 5,
};

const SETTING_KEYS = {
  ASK_PDF: 'ai_cost_ask_pdf',
  SUMMARISE: 'ai_cost_summarise',
  GENERATE_QUIZ: 'ai_cost_generate_quiz',
  GENERATE_FLASHCARDS: 'ai_cost_generate_flashcards',
  PYP_ANALYSIS: 'ai_cost_pyp_analysis',
};

const getOperationCost = async (operationType) => {
  const key = SETTING_KEYS[operationType];

  if (key) {
    const setting = await prisma.platformSetting.findUnique({
      where: { settingKey: key },
    });

    if (setting) {
      const val = Number.parseInt(setting.settingVal, 10);

      if (Number.isInteger(val) && val >= 0) {
        return val;
      }
    }
  }

  return DEFAULT_COSTS[operationType] ?? 1;
};

const invokeAiService = async (endpoint, payload) => {
  const baseUrl = env.aiServiceUrl.replace(/\/+$/, '');
  const url = `${baseUrl}${endpoint}`;

  let response;

  try {
    console.log(`[AI SERVICE] Requesting: ${url}`);

    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-AI-Service-Secret': env.aiServiceSecret,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(120000),
    });
  } catch (error) {
    console.error('[AI SERVICE CONNECTION ERROR]', {
      url,
      message: error.message,
      cause: error.cause?.message,
      code: error.cause?.code,
    });

    throw new AppError(
      'AI Study Assistant connection failed. Check backend logs.',
      503,
      'AI_SERVICE_UNAVAILABLE'
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    console.error('[AI SERVICE RESPONSE ERROR]', {
      url,
      status: response.status,
      detail: data?.detail,
    });

    throw new AppError(
      data?.detail || data?.message || 'AI processing failed',
      response.status >= 500 ? 502 : response.status,
      'AI_PROCESSING_ERROR'
    );
  }

  return data;
};

const prepareAuthorizedResourceAndCredits = async ({
  user,
  resourceId,
  operationType,
}) => {
  const resource = await prisma.resource.findUnique({
    where: { id: Number(resourceId) },
  });

  await canUserAccessResource({ resource, user });

  if (resource.fileType !== 'PDF') {
    throw new AppError(
      'AI Study Assistant currently supports PDF documents',
      400,
      'PDF_REQUIRED'
    );
  }

  const cost = await getOperationCost(operationType);

  // Initial check for a quick response.
  // Final deduction is protected by an atomic database condition.
  if (user.aiCredits < cost) {
    throw new AppError(
      `Insufficient AI credits (${user.aiCredits} available, ${cost} required)`,
      402,
      'INSUFFICIENT_CREDITS'
    );
  }

  let fileBase64 = null;

  if (env.storageProvider === 'local') {
    const fullPath = path.resolve(env.localStorageDir, resource.storageKey);
    const buf = await fs.readFile(fullPath).catch(() => null);

    if (!buf) {
      throw new AppError(
        'Document file is missing from storage',
        404,
        'FILE_OBJECT_MISSING'
      );
    }

    fileBase64 = buf.toString('base64');
  }

  return { resource, cost, fileBase64 };
};

/**
 * Records successful AI usage and deducts credits atomically.
 *
 * updateMany with aiCredits >= cost ensures that simultaneous
 * requests cannot reduce a user's balance below zero.
 *
 * Optional flashcards are saved in the same transaction.
 */
const recordSuccessfulAiUsage = async ({
  userId,
  resourceId,
  operationType,
  cost,
  aiResult,
  flashcards = null,
}) => {
  const inputTokens = Number(aiResult?.usage?.input_tokens || 0);
  const outputTokens = Number(aiResult?.usage?.output_tokens || 0);
  const estimatedCost = Number(aiResult?.usage?.estimated_cost_usd || 0);

  return prisma.$transaction(async (tx) => {
    // Atomic conditional deduction.
    const deduction = await tx.user.updateMany({
      where: {
        id: userId,
        aiCredits: { gte: cost },
      },
      data: {
        aiCredits: { decrement: cost },
      },
    });

    // No user was updated: balance is insufficient.
    if (deduction.count !== 1) {
      throw new AppError(
        'Insufficient AI credits. Please purchase more credits.',
        402,
        'INSUFFICIENT_CREDITS'
      );
    }

    const updatedUser = await tx.user.findUnique({
      where: { id: userId },
      select: { aiCredits: true },
    });

    if (!updatedUser) {
      throw new AppError(
        'User not found',
        404,
        'USER_NOT_FOUND'
      );
    }

    // Record the credit transaction.
    await tx.aiCreditTransaction.create({
      data: {
        userId,
        delta: -cost,
        balanceAfter: updatedUser.aiCredits,
        reason: `${operationType} on resource #${resourceId}`,
        referenceId: `res_${resourceId}`,
      },
    });

    // Record successful AI usage.
    await tx.aiUsage.create({
      data: {
        userId,
        resourceId,
        operationType,
        inputTokens,
        outputTokens,
        creditsUsed: cost,
        estimatedCost,
        status: 'SUCCESS',
      },
    });

    // Save flashcards inside the same transaction.
    if (flashcards && flashcards.length > 0) {
      await tx.flashcard.createMany({
        data: flashcards.map((card) => ({
          userId,
          resourceId,
          question: card.question,
          answer: card.answer,
        })),
      });
    }

    return updatedUser.aiCredits;
  });
};

export const askPdf = asyncHandler(async (req, res) => {
  const { resourceId, question, history = [] } = req.body;

  if (!resourceId || !question?.trim()) {
    throw new AppError(
      'resourceId and question are required',
      400,
      'VALIDATION_ERROR'
    );
  }

  const { resource, cost, fileBase64 } =
    await prepareAuthorizedResourceAndCredits({
      user: req.user,
      resourceId,
      operationType: 'ASK_PDF',
    });

  // Do not deduct credits if AI call fails.
  const aiResult = await invokeAiService('/ask', {
    resource_id: resource.id,
    version: resource.currentVersion,
    question: question.trim(),
    history,
    file_base64: fileBase64,
  });

  const remainingCredits = await recordSuccessfulAiUsage({
    userId: req.user.id,
    resourceId: resource.id,
    operationType: 'ASK_PDF',
    cost,
    aiResult,
  });

  res.json({
    success: true,
    data: {
      answer: aiResult.answer,
      sources: aiResult.sources || [],
      creditsUsed: cost,
      remainingCredits,
    },
  });
});

export const summarisePdf = asyncHandler(async (req, res) => {
  const { resourceId, mode = 'short' } = req.body;

  if (!resourceId) {
    throw new AppError(
      'resourceId is required',
      400,
      'VALIDATION_ERROR'
    );
  }

  const { resource, cost, fileBase64 } =
    await prepareAuthorizedResourceAndCredits({
      user: req.user,
      resourceId,
      operationType: 'SUMMARISE',
    });

  const aiResult = await invokeAiService('/summarise', {
    resource_id: resource.id,
    version: resource.currentVersion,
    mode,
    file_base64: fileBase64,
  });

  const remainingCredits = await recordSuccessfulAiUsage({
    userId: req.user.id,
    resourceId: resource.id,
    operationType: 'SUMMARISE',
    cost,
    aiResult,
  });

  res.json({
    success: true,
    data: {
      summary: aiResult.summary,
      keyConcepts: aiResult.key_concepts || [],
      creditsUsed: cost,
      remainingCredits,
    },
  });
});

export const generateQuiz = asyncHandler(async (req, res) => {
  const {
    resourceId,
    questionType = 'mcq',
    difficulty = 'medium',
    count = 5,
  } = req.body;

  if (!resourceId) {
    throw new AppError(
      'resourceId is required',
      400,
      'VALIDATION_ERROR'
    );
  }

  const { resource, cost, fileBase64 } =
    await prepareAuthorizedResourceAndCredits({
      user: req.user,
      resourceId,
      operationType: 'GENERATE_QUIZ',
    });

  const aiResult = await invokeAiService('/generate-quiz', {
    resource_id: resource.id,
    version: resource.currentVersion,
    question_type: questionType,
    difficulty,
    count: Math.min(20, Math.max(1, Number(count) || 5)),
    file_base64: fileBase64,
  });

  const remainingCredits = await recordSuccessfulAiUsage({
    userId: req.user.id,
    resourceId: resource.id,
    operationType: 'GENERATE_QUIZ',
    cost,
    aiResult,
  });

  res.json({
    success: true,
    data: {
      questions: aiResult.questions || [],
      creditsUsed: cost,
      remainingCredits,
    },
  });
});

export const generateFlashcards = asyncHandler(async (req, res) => {
  const {
    resourceId,
    count = 8,
    saveToDeck = true,
  } = req.body;

  if (!resourceId) {
    throw new AppError(
      'resourceId is required',
      400,
      'VALIDATION_ERROR'
    );
  }

  const { resource, cost, fileBase64 } =
    await prepareAuthorizedResourceAndCredits({
      user: req.user,
      resourceId,
      operationType: 'GENERATE_FLASHCARDS',
    });

  const aiResult = await invokeAiService('/generate-flashcards', {
    resource_id: resource.id,
    version: resource.currentVersion,
    count: Math.min(25, Math.max(1, Number(count) || 8)),
    file_base64: fileBase64,
  });

  const cards = aiResult.flashcards || [];

  // Credit deduction and flashcard saving happen together.
  const remainingCredits = await recordSuccessfulAiUsage({
    userId: req.user.id,
    resourceId: resource.id,
    operationType: 'GENERATE_FLASHCARDS',
    cost,
    aiResult,
    flashcards: saveToDeck ? cards : null,
  });

  res.json({
    success: true,
    data: {
      flashcards: cards,
      creditsUsed: cost,
      remainingCredits,
    },
  });
});

export const analysePyp = asyncHandler(async (req, res) => {
  const { resourceId } = req.body;

  if (!resourceId) {
    throw new AppError(
      'resourceId is required',
      400,
      'VALIDATION_ERROR'
    );
  }

  const { resource, cost, fileBase64 } =
    await prepareAuthorizedResourceAndCredits({
      user: req.user,
      resourceId,
      operationType: 'PYP_ANALYSIS',
    });

  const aiResult = await invokeAiService('/analyse-pyp', {
    resource_id: resource.id,
    version: resource.currentVersion,
    file_base64: fileBase64,
  });

  const remainingCredits = await recordSuccessfulAiUsage({
    userId: req.user.id,
    resourceId: resource.id,
    operationType: 'PYP_ANALYSIS',
    cost,
    aiResult,
  });

  res.json({
    success: true,
    data: {
      analysis: aiResult.analysis,
      creditsUsed: cost,
      remainingCredits,
    },
  });
});

export const getAiUsage = asyncHandler(async (req, res) => {
  const [usages, transactions, user] = await Promise.all([
    prisma.aiUsage.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: {
        resource: {
          select: { id: true, title: true },
        },
      },
    }),

    prisma.aiCreditTransaction.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),

    prisma.user.findUnique({
      where: { id: req.user.id },
      select: { aiCredits: true },
    }),
  ]);

  res.json({
    success: true,
    data: {
      aiCredits: user?.aiCredits ?? 0,
      usages,
      transactions,
    },
  });
});

export const listFlashcards = asyncHandler(async (req, res) => {
  const flashcards = await prisma.flashcard.findMany({
    where: { userId: req.user.id },
    include: {
      resource: {
        select: { id: true, title: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({
    success: true,
    data: { flashcards },
  });
});

export const toggleFlashcardMastered = asyncHandler(async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);

  const existing = await prisma.flashcard.findFirst({
    where: {
      id,
      userId: req.user.id,
    },
  });

  if (!existing) {
    throw new AppError(
      'Flashcard not found',
      404,
      'NOT_FOUND'
    );
  }

  const updated = await prisma.flashcard.update({
    where: { id },
    data: { mastered: !existing.mastered },
  });

  res.json({
    success: true,
    data: { flashcard: updated },
  });
});
