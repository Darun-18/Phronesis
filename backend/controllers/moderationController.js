import { prisma } from '../config/prisma.js';
import { AppError, asyncHandler } from '../utils/errors.js';

export const listReports = asyncHandler(async (req, res) => {
  const status = req.query.status;
  const reports = await prisma.report.findMany({
    where: status ? { status } : undefined,
    include: {
      resource: {
        select: {
          id: true,
          title: true,
          status: true,
          visibility: true,
          owner: { select: { id: true, name: true, email: true } },
        },
      },
      reporter: { select: { id: true, name: true, email: true } },
      reviewer: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ success: true, data: { reports } });
});

export const resolveReport = asyncHandler(async (req, res) => {
  const reportId = Number.parseInt(req.params.id, 10);
  const { status, resolutionNote, resourceAction } = req.body;

  const report = await prisma.report.findUnique({
    where: { id: reportId },
    include: { resource: true },
  });
  if (!report) {
    throw new AppError('Report not found', 404, 'REPORT_NOT_FOUND');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const resolved = await tx.report.update({
      where: { id: reportId },
      data: {
        status: status || 'RESOLVED',
        resolutionNote: resolutionNote || null,
        reviewedBy: req.user.id,
        resolvedAt: new Date(),
      },
    });

    if (resourceAction === 'RESTRICT' || resourceAction === 'REMOVE') {
      const nextStatus = resourceAction === 'REMOVE' ? 'REMOVED' : 'RESTRICTED';
      await tx.resource.update({
        where: { id: report.resourceId },
        data: { status: nextStatus, visibility: 'PRIVATE' },
      });
      await tx.notification.create({
        data: {
          userId: report.resource.ownerId,
          type: 'MODERATION_ACTION',
          title: `Resource ${nextStatus}`,
          message: `Your resource "${report.resource.title}" was marked ${nextStatus} following moderation review.${resolutionNote ? ` Note: ${resolutionNote}` : ''}`,
        },
      });
    }

    return resolved;
  });

  res.json({ success: true, data: { report: updated } });
});

export const updateResourceModerationStatus = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);
  const { status } = req.body;
  if (!['ACTIVE', 'RESTRICTED', 'REMOVED'].includes(status)) {
    throw new AppError('Invalid moderation status', 400, 'INVALID_STATUS');
  }

  const updated = await prisma.resource.update({
    where: { id: resourceId },
    data: {
      status,
      ...(status !== 'ACTIVE' ? { visibility: 'PRIVATE' } : {}),
    },
  });

  res.json({ success: true, data: { resource: updated } });
});
