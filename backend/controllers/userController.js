import { prisma } from '../config/prisma.js';
import { asyncHandler, AppError } from '../utils/errors.js';
import { clearAuthCookie } from '../middleware/authMiddleware.js';
import { validateAcademicSelection } from '../services/academicValidationService.js';

export const getUserProfile = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      emailVerified: true,
      aiCredits: true,
      storageUsedBytes: true,
      profileImage: true,
      bio: true,
      createdAt: true,
      memberships: {
        include: { college: true, department: true, programme: true, course: true },
      },
    },
  });
  res.json({ success: true, data: { user } });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, bio, collegeId, departmentId, programmeId, courseId, currentSemester, collegeEmail } =
    req.body;

  const { resolvedCollegeId } = await validateAcademicSelection({
    collegeId,
    departmentId,
    programmeId,
    courseId,
  });

  const targetCollegeId = collegeId ?? resolvedCollegeId;

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: req.user.id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(bio !== undefined ? { bio } : {}),
      },
    });

    if (targetCollegeId) {
      await tx.collegeMembership.updateMany({
        where: { userId: req.user.id, collegeId: { not: targetCollegeId }, isPrimary: true },
        data: { isPrimary: false },
      });
      await tx.collegeMembership.upsert({
        where: { userId_collegeId: { userId: req.user.id, collegeId: targetCollegeId } },
        update: {
          departmentId: departmentId === undefined ? undefined : departmentId || null,
          programmeId: programmeId === undefined ? undefined : programmeId || null,
          courseId: courseId === undefined ? undefined : courseId || null,
          currentSemester: currentSemester ?? undefined,
          collegeEmail: collegeEmail === undefined ? undefined : collegeEmail || null,
          isPrimary: true,
        },
        create: {
          userId: req.user.id,
          collegeId: targetCollegeId,
          departmentId: departmentId || null,
          programmeId: programmeId || null,
          courseId: courseId || null,
          currentSemester: currentSemester || 1,
          collegeEmail: collegeEmail || null,
          isPrimary: true,
        },
      });
    } else if (
      currentSemester !== undefined ||
      departmentId !== undefined ||
      programmeId !== undefined ||
      courseId !== undefined ||
      collegeEmail !== undefined
    ) {
      const primary = await tx.collegeMembership.findFirst({
        where: { userId: req.user.id, isPrimary: true },
      });
      if (primary) {
        await tx.collegeMembership.update({
          where: { id: primary.id },
          data: {
            ...(currentSemester !== undefined ? { currentSemester } : {}),
            ...(departmentId !== undefined ? { departmentId: departmentId || null } : {}),
            ...(programmeId !== undefined ? { programmeId: programmeId || null } : {}),
            ...(courseId !== undefined ? { courseId: courseId || null } : {}),
            ...(collegeEmail !== undefined ? { collegeEmail: collegeEmail || null } : {}),
          },
        });
      }
    }

    return user;
  });

  res.json({ success: true, data: { id: updated.id, name: updated.name, bio: updated.bio } });
});

export const getDashboardSummary = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const [
    personalCount,
    savedCount,
    recentUploads,
    recentActivities,
    folders,
    favourites,
    notifications,
    activeSubscription,
  ] = await Promise.all([
    prisma.resource.count({
      where: { ownerId: userId, status: { not: 'REMOVED' } },
    }),
    prisma.savedResource.count({
      where: { userId, resource: { status: 'ACTIVE' } },
    }),
    prisma.resource.findMany({
      where: { ownerId: userId, status: { not: 'REMOVED' } },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { subject: true, unit: true, college: true },
    }),
    prisma.userActivity.findMany({
      where: { userId, action: 'OPEN_RESOURCE', resourceId: { not: null } },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: {
        resource: {
          include: { subject: true, owner: { select: { id: true, name: true } } },
        },
      },
    }),
    prisma.folder.findMany({
      where: { userId, parentId: null },
      orderBy: { name: 'asc' },
      include: { _count: { select: { resources: true, savedResources: true, children: true } } },
    }),
    prisma.bookmark.findMany({
      where: { userId, resource: { status: { not: 'REMOVED' } } },
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        resource: {
          include: { subject: true, owner: { select: { id: true, name: true } } },
        },
      },
    }),
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 6,
    }),
    prisma.subscription.findFirst({
      where: { userId, status: 'ACTIVE' },
      orderBy: { createdAt: 'desc' },
      include: { plan: true },
    }),
  ]);

  const storageLimitMb = activeSubscription?.plan?.storageLimitMb ?? 250;

  res.json({
    success: true,
    data: {
      stats: {
        totalPersonalDocuments: personalCount,
        totalSavedResources: savedCount,
        storageUsedBytes: Number(req.user.storageUsedBytes || 0),
        storageLimitMb,
        aiCredits: req.user.aiCredits,
        planName: activeSubscription?.plan?.name || 'Free',
      },
      recentUploads,
      recentlyOpened: recentActivities.map((a) => a.resource).filter(Boolean),
      folders,
      favourites: favourites.map((b) => b.resource),
      notifications,
    },
  });
});

export const deleteAccount = asyncHandler(async (req, res) => {
  if (req.user.role === 'SUPER_ADMIN') {
    throw new AppError('Super administrators cannot delete their own account via self-service', 400, 'FORBIDDEN');
  }
  await prisma.user.update({
    where: { id: req.user.id },
    data: { status: 'DELETED', email: `deleted_${req.user.id}_${Date.now()}@deleted.local` },
  });
  clearAuthCookie(req.res);
  res.json({ success: true, message: 'Account deleted' });
});

export const listNotifications = asyncHandler(async (req, res) => {
  const notifications = await prisma.notification.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  res.json({ success: true, data: { notifications, unreadCount } });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  await prisma.notification.updateMany({
    where: { id, userId: req.user.id },
    data: { isRead: true },
  });
  res.json({ success: true });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await prisma.notification.updateMany({
    where: { userId: req.user.id, isRead: false },
    data: { isRead: true },
  });
  res.json({ success: true });
});
