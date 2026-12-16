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
      ? prisma.collegeMembership.count({ where: { collegeId: { in: collegeScope } } })
      : prisma.user.count({ where: { status: { not: 'DELETED' } } }),
    collegeScope
      ? prisma.college.count({ where: { id: { in: collegeScope } } })
      : prisma.college.count(),
    prisma.resource.count({
      where: {
        status: { not: 'REMOVED' },
        ...(collegeScope ? { collegeId: { in: collegeScope } } : {}),
      },
    }),
    prisma.resource.count({
      where: {
        status: 'ACTIVE',
        visibility: 'PUBLIC',
        ...(collegeScope ? { collegeId: { in: collegeScope } } : {}),
      },
    }),
    prisma.report.count({
      where: {
        status: 'OPEN',
        ...(collegeScope ? { resource: { collegeId: { in: collegeScope } } } : {}),
      },
    }),
    collegeScope
      ? Promise.resolve(0)
      : prisma.subscription.count({ where: { status: 'ACTIVE' } }),
    collegeScope
      ? Promise.resolve({ _sum: { creditsUsed: 0 }, _count: { id: 0 } })
      : prisma.aiUsage.aggregate({
          _sum: { creditsUsed: true, inputTokens: true, outputTokens: true },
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
      memberships: { include: { college: { select: { name: true } } }, take: 1 },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  res.json({ success: true, data: { users } });
});

export const updateUserRoleOrStatus = asyncHandler(async (req, res) => {
  const userId = Number.parseInt(req.params.id, 10);
  const { role, status, aiCredits } = req.body;

  if (userId === req.user.id && role && role !== 'SUPER_ADMIN') {
    throw new AppError('Cannot demote your own Super Admin role', 400, 'SELF_DEMOTE_FORBIDDEN');
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(role ? { role } : {}),
      ...(status ? { status } : {}),
      ...(aiCredits !== undefined ? { aiCredits: Number(aiCredits) } : {}),
    },
    select: { id: true, name: true, email: true, role: true, status: true, aiCredits: true },
  });
  res.json({ success: true, data: { user } });
});

export const upsertPlan = asyncHandler(async (req, res) => {
  const { id, name, slug, priceInr, monthlyCredits, storageLimitMb, featuresJson, isActive } =
    req.body;
  const plan = id
    ? await prisma.plan.update({
        where: { id: Number(id) },
        data: { name, priceInr: Number(priceInr), monthlyCredits: Number(monthlyCredits), storageLimitMb: Number(storageLimitMb), featuresJson, isActive },
      })
    : await prisma.plan.create({
        data: {
          name,
          slug,
          priceInr: Number(priceInr),
          monthlyCredits: Number(monthlyCredits),
          storageLimitMb: Number(storageLimitMb),
          featuresJson: featuresJson || {},
          isActive: isActive ?? true,
        },
      });
  res.json({ success: true, data: { plan } });
});

export const listSettings = asyncHandler(async (_req, res) => {
  const settings = await prisma.platformSetting.findMany({ orderBy: { settingKey: 'asc' } });
  res.json({ success: true, data: { settings } });
});

export const updateSetting = asyncHandler(async (req, res) => {
  const { settingKey, settingVal } = req.body;
  const setting = await prisma.platformSetting.upsert({
    where: { settingKey },
    update: { settingVal: String(settingVal) },
    create: { settingKey, settingVal: String(settingVal) },
  });
  res.json({ success: true, data: { setting } });
});
