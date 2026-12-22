
import { prisma } from '../config/prisma.js';
import { AppError, asyncHandler } from '../utils/errors.js';

export const getPlatformStats = asyncHandler(async (req, res) => {
  let collegeScope = null;

  if (req.user.role === 'COLLEGE_ADMIN') {
    const memberships = await prisma.collegeMembership.findMany({
      where: { userId: req.user.id },
      select: { collegeId: true },
    });

    collegeScope = memberships.map((m) => m.collegeId);
  }

  const [
    totalUsers,
    totalColleges,
    totalResources,
    publicResources,
    openReports,
    activeSubscriptions,
    aiUsageAgg,
  ] = await Promise.all([
    collegeScope
      ? prisma.collegeMembership.count({
          where: { collegeId: { in: collegeScope } },
        })
      : prisma.user.count({
          where: { status: { not: 'DELETED' } },
        }),

    collegeScope
      ? prisma.college.count({
          where: { id: { in: collegeScope } },
        })
      : prisma.college.count(),

    prisma.resource.count({
      where: {
        status: { not: 'REMOVED' },
        ...(collegeScope
          ? { collegeId: { in: collegeScope } }
          : {}),
      },
    }),

    prisma.resource.count({
      where: {
        status: 'ACTIVE',
        visibility: 'PUBLIC',
        ...(collegeScope
          ? { collegeId: { in: collegeScope } }
          : {}),
      },
    }),

    prisma.report.count({
      where: {
        status: 'OPEN',
        ...(collegeScope
          ? { resource: { collegeId: { in: collegeScope } } }
          : {}),
      },
    }),

    collegeScope
      ? Promise.resolve(0)
      : prisma.subscription.count({
          where: { status: 'ACTIVE' },
        }),

    collegeScope
      ? Promise.resolve({
          _sum: { creditsUsed: 0, inputTokens: 0, outputTokens: 0 },
          _count: { id: 0 },
        })
      : prisma.aiUsage.aggregate({
          _sum: {
            creditsUsed: true,
            inputTokens: true,
            outputTokens: true,
          },
          _count: { id: true },
        }),
  ]);

  res.json({
    success: true,
    data: {
      totalUsers,
      totalColleges,
      totalResources,
      publicResources,
      openReports,
      activeSubscriptions,
      aiStats: {
        totalRequests: aiUsageAgg._count.id,
        totalCreditsUsed: aiUsageAgg._sum.creditsUsed || 0,
      },
    },
  });
});

export const listUsers = asyncHandler(async (_req, res) => {
  const users = await prisma.user.findMany({
    where: { status: { not: 'DELETED' } },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      emailVerified: true,
      aiCredits: true,
      createdAt: true,
      memberships: {
        include: {
          college: {
            select: { name: true },
          },
        },
        take: 1,
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  res.json({
    success: true,
    data: { users },
  });
});

export const updateUserRoleOrStatus = asyncHandler(async (req, res) => {
  const userId = Number.parseInt(req.params.id, 10);
  const { role, status, aiCredits } = req.body;

  if (!Number.isInteger(userId) || userId <= 0) {
    throw new AppError(
      'Invalid user ID',
      400,
      'VALIDATION_ERROR'
    );
  }

  if (userId === req.user.id && role && role !== 'SUPER_ADMIN') {
    throw new AppError(
      'Cannot demote your own Super Admin role',
      400,
      'SELF_DEMOTE_FORBIDDEN'
    );
  }

  let creditAdjustment;

  if (aiCredits !== undefined) {
    const newCredits = Number(aiCredits);

    if (!Number.isInteger(newCredits) || newCredits < 0) {
      throw new AppError(
        'AI credits must be a non-negative integer',
        400,
        'INVALID_CREDITS'
      );
    }

    creditAdjustment = newCredits;
  }

  const user = await prisma.$transaction(async (tx) => {
    const existingUser = await tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        aiCredits: true,
      },
    });

    if (!existingUser) {
      throw new AppError(
        'User not found',
        404,
        'USER_NOT_FOUND'
      );
    }

    const updateData = {
      ...(role ? { role } : {}),
      ...(status ? { status } : {}),
      ...(creditAdjustment !== undefined
        ? { aiCredits: creditAdjustment }
        : {}),
    };

    const updatedUser = await tx.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        aiCredits: true,
      },
    });

    // Record manual credit changes in the credit ledger.
    if (creditAdjustment !== undefined) {
      const delta = creditAdjustment - existingUser.aiCredits;

      if (delta !== 0) {
        await tx.aiCreditTransaction.create({
          data: {
            userId,
            delta,
            balanceAfter: creditAdjustment,
            reason: 'ADMIN_CREDIT_ADJUSTMENT',
            referenceId: `admin:${req.user.id}:${Date.now()}`,
          },
        });
      }
    }

    return updatedUser;
  });

  res.json({
    success: true,
    data: { user },
  });
});

export const upsertPlan = asyncHandler(async (req, res) => {
  const {
    id,
    name,
    slug,
    priceInr,
    credits,
    monthlyCredits,
    storageLimitMb,
    featuresJson,
    isActive,
  } = req.body;

  // Accept monthlyCredits temporarily for compatibility with
  // an older admin frontend, but store it in the new credits field.
  const planCredits = Number(credits ?? monthlyCredits);
  const price = Number(priceInr);
  const storage = Number(storageLimitMb);

  if (!name || !String(name).trim()) {
    throw new AppError(
      'Plan name is required',
      400,
      'VALIDATION_ERROR'
    );
  }

  if (!Number.isInteger(price) || price < 0) {
    throw new AppError(
      'Plan price must be a non-negative integer',
      400,
      'VALIDATION_ERROR'
    );
  }

  if (!Number.isInteger(planCredits) || planCredits < 0) {
    throw new AppError(
      'Plan credits must be a non-negative integer',
      400,
      'VALIDATION_ERROR'
    );
  }

  if (!Number.isInteger(storage) || storage < 0) {
    throw new AppError(
      'Storage limit must be a non-negative integer',
      400,
      'VALIDATION_ERROR'
    );
  }

  if (!id && (!slug || !String(slug).trim())) {
    throw new AppError(
      'Plan slug is required',
      400,
      'VALIDATION_ERROR'
    );
  }

  const planData = {
    name: String(name).trim(),
    priceInr: price,
    credits: planCredits,
    storageLimitMb: storage,
    featuresJson: featuresJson ?? {},
    ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
  };

  const plan = id
    ? await prisma.plan.update({
        where: { id: Number(id) },
        data: planData,
      })
    : await prisma.plan.create({
        data: {
          ...planData,
          slug: String(slug).trim().toLowerCase(),
          isActive: isActive ?? true,
        },
      });

  res.json({
    success: true,
    data: { plan },
  });
});

export const listSettings = asyncHandler(async (_req, res) => {
  const settings = await prisma.platformSetting.findMany({
    orderBy: { settingKey: 'asc' },
  });

  res.json({
    success: true,
    data: { settings },
  });
});

export const updateSetting = asyncHandler(async (req, res) => {
  const { settingKey, settingVal } = req.body;

  if (!settingKey || settingVal === undefined) {
    throw new AppError(
      'settingKey and settingVal are required',
      400,
      'VALIDATION_ERROR'
    );
  }

  const setting = await prisma.platformSetting.upsert({
    where: { settingKey },
    update: { settingVal: String(settingVal) },
    create: {
      settingKey,
      settingVal: String(settingVal),
    },
  });

  res.json({
    success: true,
    data: { setting },
  });
});
