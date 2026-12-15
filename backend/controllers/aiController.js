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
    const setting = await prisma.platformSetting.findUnique({ where: { settingKey: key } });
    if (setting) {
      const val = Number.parseInt(setting.settingVal, 10);
      if (!Number.isNaN(val) && val >= 0) return val;
    }
  }
  return DEFAULT_COSTS[operationType] ?? 1;
};

const invokeAiService = async (endpoint, payload) => {
  let response;
  try {
    response = await fetch(`${env.aiServiceUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-AI-Service-Secret': env.aiServiceSecret,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new AppError(
      'AI Study Assistant service is currently unreachable. Start ai-service on port 8000.',
      503,
      'AI_SERVICE_UNAVAILABLE'
    );
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new AppError(
      data?.detail || data?.message || 'AI processing failed',
      response.status >= 500 ? 502 : response.status,
      'AI_PROCESSING_ERROR'
    );
  }
  return data;
};

const prepareAuthorizedResourceAndCredits = async ({ user, resourceId, operationType }) => {
  const resource = await prisma.resource.findUnique({ where: { id: Number(resourceId) } });
  await canUserAccessResource({ resource, user });

  if (resource.fileType !== 'PDF') {
    throw new AppError('AI Study Assistant currently supports PDF documents', 400, 'PDF_REQUIRED');
  }

  const cost = await getOperationCost(operationType);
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
      throw new AppError('Document file is missing from storage', 404, 'FILE_OBJECT_MISSING');
    }
    fileBase64 = buf.toString('base64');
  }

  return { resource, cost, fileBase64 };
};

const recordSuccessfulAiUsage = async ({
  userId,
  resourceId,
  operationType,
  cost,
  aiResult,
}) => {
  const inputTokens = Number(aiResult?.usage?.input_tokens || 0);
  const outputTokens = Number(aiResult?.usage?.output_tokens || 0);
  const estimatedCost = Number(aiResult?.usage?.estimated_cost_usd || 0);

  return prisma.$transaction(async (tx) => {
    const updatedUser = await tx.user.update({
      where: { id: userId },
      data: { aiCredits: { decrement: cost } },
      select: { aiCredits: true },
    });

    await tx.aiCreditTransaction.create({
      data: {
        userId,
        delta: -cost,
        balanceAfter: updatedUser.aiCredits,
        reason: `${operationType} on resource #${resourceId}`,
        referenceId: `res_${resourceId}`,
      },
    });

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

    return updatedUser.aiCredits;
  });
};

export const askPdf = asyncHandler(async (req, res) => {
  const { resourceId, question, history = [] } = req.body;
  if (!resourceId || !question?.trim()) {
    throw new AppError('resourceId and question are required', 400, 'VALIDATION_ERROR');
  }

  const { resource, cost, fileBase64 } = await prepareAuthorizedResourceAndCredits({
    user: req.user,
    resourceId,
    operationType: 'ASK_PDF',
  });

  // Do not deduct credits if AI call fails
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
    throw new AppError('resourceId is required', 400, 'VALIDATION_ERROR');
  }

  const { resource, cost, fileBase64 } = await prepareAuthorizedResourceAndCredits({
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
  const { resourceId, questionType = 'mcq', difficulty = 'medium', count = 5 } = req.body;
  if (!resourceId) {
    throw new AppError('resourceId is required', 400, 'VALIDATION_ERROR');
  }

  const { resource, cost, fileBase64 } = await prepareAuthorizedResourceAndCredits({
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
  const { resourceId, count = 8, saveToDeck = true } = req.body;
  if (!resourceId) {
    throw new AppError('resourceId is required', 400, 'VALIDATION_ERROR');
  }

  const { resource, cost, fileBase64 } = await prepareAuthorizedResourceAndCredits({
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
  if (saveToDeck && cards.length > 0) {
    await prisma.flashcard.createMany({
      data: cards.map((c) => ({
        userId: req.user.id,
        resourceId: resource.id,
        question: c.question,
        answer: c.answer,
      })),
    });
  }

  const remainingCredits = await recordSuccessfulAiUsage({
    userId: req.user.id,
    resourceId: resource.id,
    operationType: 'GENERATE_FLASHCARDS',
    cost,
    aiResult,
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
    throw new AppError('resourceId is required', 400, 'VALIDATION_ERROR');
  }

  const { resource, cost, fileBase64 } = await prepareAuthorizedResourceAndCredits({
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
  const [usages, transactions] = await Promise.all([
    prisma.aiUsage.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: { resource: { select: { id: true, title: true } } },
    }),
    prisma.aiCreditTransaction.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
  ]);

  res.json({
    success: true,
    data: {
      aiCredits: req.user.aiCredits,
      usages,
      transactions,
    },
  });
});

export const listFlashcards = asyncHandler(async (req, res) => {
  const flashcards = await prisma.flashcard.findMany({
    where: { userId: req.user.id },
    include: { resource: { select: { id: true, title: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ success: true, data: { flashcards } });
});

export const toggleFlashcardMastered = asyncHandler(async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const existing = await prisma.flashcard.findFirst({ where: { id, userId: req.user.id } });
  if (!existing) {
    throw new AppError('Flashcard not found', 404, 'NOT_FOUND');
  }
  const updated = await prisma.flashcard.update({
    where: { id },
    data: { mastered: !existing.mastered },
  });
  res.json({ success: true, data: { flashcard: updated } });
});
