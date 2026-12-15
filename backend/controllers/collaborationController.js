import { prisma } from '../config/prisma.js';
import { asyncHandler } from '../utils/errors.js';
import { canUserAccessResource } from '../services/accessService.js';

export const listComments = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);
  const resource = await prisma.resource.findUnique({ where: { id: resourceId } });
  await canUserAccessResource({ resource, user: req.user });

  const comments = await prisma.comment.findMany({
    where: { resourceId, parentId: null },
    include: {
      user: { select: { id: true, name: true, profileImage: true } },
      replies: {
        include: { user: { select: { id: true, name: true, profileImage: true } } },
        orderBy: { createdAt: 'asc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ success: true, data: { comments } });
});

export const addComment = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);
  const resource = await prisma.resource.findUnique({ where: { id: resourceId } });
  await canUserAccessResource({ resource, user: req.user });

  const comment = await prisma.comment.create({
    data: {
      resourceId,
      userId: req.user.id,
      body: req.body.body,
      parentId: req.body.parentId || null,
    },
    include: { user: { select: { id: true, name: true, profileImage: true } } },
  });

  if (resource.ownerId !== req.user.id) {
    await prisma.notification.create({
      data: {
        userId: resource.ownerId,
        type: 'NEW_COMMENT',
        title: 'New Comment on Your Resource',
        message: `${req.user.name} commented on "${resource.title}".`,
        link: `/resources/${resourceId}`,
      },
    });
  }

  res.status(201).json({ success: true, data: { comment } });
});

export const rateResource = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);
  const resource = await prisma.resource.findUnique({ where: { id: resourceId } });
  await canUserAccessResource({ resource, user: req.user });

  const rating = await prisma.resourceRating.upsert({
    where: { userId_resourceId: { userId: req.user.id, resourceId } },
    update: { rating: req.body.rating, helpful: req.body.helpful },
    create: {
      userId: req.user.id,
      resourceId,
      rating: req.body.rating,
      helpful: req.body.helpful,
    },
  });

  res.json({ success: true, data: { rating } });
});

export const reportResource = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);
  const resource = await prisma.resource.findUnique({ where: { id: resourceId } });
  await canUserAccessResource({ resource, user: req.user });

  const report = await prisma.report.create({
    data: {
      resourceId,
      reporterId: req.user.id,
      reason: req.body.reason,
      details: req.body.details || null,
    },
  });

  res.status(201).json({
    success: true,
    data: { report },
    message: 'Report submitted for moderator review',
  });
});
