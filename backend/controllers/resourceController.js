
import fs from 'node:fs';
import { prisma } from '../config/prisma.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { generateRandomToken } from '../utils/crypto.js';
import { canUserAccessResource } from '../services/accessService.js';
import {
  computeLocalFileHash,
  deleteObject,
  generateStorageKey,
  getSignedUploadTarget,
  readObjectInfoAndStream,
  saveLocalObject,
  validateFileMetadata,
} from '../services/storageService.js';

const resourceInclude = {
  owner: {
    select: {
      id: true,
      name: true,
      profileImage: true,
      memberships: {
        where: { isPrimary: true },
        include: {
          college: {
            select: { id: true, name: true, shortCode: true },
          },
        },
        take: 1,
      },
    },
  },
  college: { select: { id: true, name: true, shortCode: true } },
  subject: {
    include: {
      semester: true,
      course: {
        include: { department: true, programme: true },
      },
    },
  },
  unit: true,
  folder: { select: { id: true, name: true } },
  _count: {
    select: { comments: true, ratings: true, savedBy: true },
  },
};

// --------------------------------------------------
// INITIAL RESOURCE UPLOAD
// --------------------------------------------------

export const initUpload = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    tags,
    filename,
    mimeType,
    fileSize,
    folderId,
    collegeId,
    subjectId,
    unitId,
    allowDownload,
    uploaderDeclaredOk,
  } = req.body;

  const { ext, safeFilename } = validateFileMetadata({
    filename,
    mimeType,
    fileSize,
  });

  if (folderId) {
    const folder = await prisma.folder.findFirst({
      where: {
        id: folderId,
        userId: req.user.id,
      },
    });

    if (!folder) {
      throw new AppError(
        'Target folder not found',
        404,
        'FOLDER_NOT_FOUND'
      );
    }
  }

  const activeSub = await prisma.subscription.findFirst({
    where: {
      userId: req.user.id,
      status: 'ACTIVE',
    },
    include: { plan: true },
    orderBy: { createdAt: 'desc' },
  });

  const limitBytes = BigInt(
    (activeSub?.plan?.storageLimitMb ?? 250) * 1024 * 1024
  );

  if (
    BigInt(req.user.storageUsedBytes || 0) +
    BigInt(fileSize) >
    limitBytes
  ) {
    throw new AppError(
      'Storage limit reached for your current plan',
      403,
      'STORAGE_LIMIT_EXCEEDED'
    );
  }

  const storageKey = generateStorageKey(
    req.user.id,
    safeFilename
  );

  const resolvedCollegeId =
    collegeId ||
    req.user.memberships?.[0]?.collegeId ||
    null;

  const resource = await prisma.resource.create({
    data: {
      ownerId: req.user.id,
      folderId: folderId || null,
      collegeId: resolvedCollegeId,
      subjectId: subjectId || null,
      unitId: unitId || null,
      title,
      description: description || null,
      tags: tags || null,
      originalFilename: safeFilename,
      storageKey,
      fileType: ext,
      mimeType,
      fileSize: BigInt(fileSize),
      visibility: 'PRIVATE',
      status: 'PENDING',
      allowDownload: allowDownload ?? true,
      uploaderDeclaredOk: uploaderDeclaredOk ?? true,
    },
  });

  const uploadTarget = await getSignedUploadTarget({
    resourceId: resource.id,
    storageKey,
    mimeType,
  });

  res.status(201).json({
    success: true,
    data: {
      resourceId: resource.id,
      storageKey,
      uploadTarget,
    },
  });
});

// --------------------------------------------------
// LOCAL FILE UPLOAD
// --------------------------------------------------

export const localUpload = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);

  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
  });

  if (!resource || resource.ownerId !== req.user.id) {
    throw new AppError(
      'Resource not found or unauthorized',
      404,
      'RESOURCE_NOT_FOUND'
    );
  }

  const buffer = req.body;

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError(
      'File binary payload is required',
      400,
      'EMPTY_UPLOAD'
    );
  }

  const targetKey = req.query.versionKey
    ? String(req.query.versionKey)
    : resource.storageKey;

  if (!targetKey.startsWith(`resources/${req.user.id}/`)) {
    throw new AppError(
      'Invalid upload key',
      403,
      'FORBIDDEN'
    );
  }

  const saved = await saveLocalObject({
    storageKey: targetKey,
    buffer,
    filename: resource.originalFilename,
  });

  res.json({
    success: true,
    data: {
      sha256Hash: saved.sha256Hash,
      fileSize: saved.fileSize,
    },
  });
});

// --------------------------------------------------
// COMPLETE INITIAL UPLOAD
// --------------------------------------------------

export const completeUpload = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);

  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
  });

  if (!resource || resource.ownerId !== req.user.id) {
    throw new AppError(
      'Resource not found or unauthorized',
      404,
      'RESOURCE_NOT_FOUND'
    );
  }

  let sha256Hash = req.body.sha256Hash || null;
  let actualSize = Number(resource.fileSize);

  const localInfo = await computeLocalFileHash(
    resource.storageKey
  ).catch(() => null);

  if (localInfo) {
    sha256Hash = localInfo.sha256Hash;
    actualSize = localInfo.fileSize;
  }

  const duplicateMatch = sha256Hash
    ? await prisma.resource.findFirst({
        where: {
          sha256Hash,
          id: { not: resource.id },
          status: 'ACTIVE',
          visibility: {
            in: ['PUBLIC', 'COLLEGE'],
          },
        },
        select: {
          id: true,
          title: true,
        },
      })
    : null;

  const updated = await prisma.$transaction(async (tx) => {
    const version = await tx.resourceVersion.upsert({
      where: {
        resourceId_versionNumber: {
          resourceId: resource.id,
          versionNumber: 1,
        },
      },
      update: {
        sha256Hash,
        fileSize: BigInt(actualSize),
      },
      create: {
        resourceId: resource.id,
        versionNumber: 1,
        storageKey: resource.storageKey,
        fileSize: BigInt(actualSize),
        sha256Hash,
        changeNote: 'Initial upload',
      },
    });

    const updatedRes = await tx.resource.update({
      where: { id: resource.id },
      data: {
        status: 'ACTIVE',
        sha256Hash,
        fileSize: BigInt(actualSize),
        currentVersion: 1,
      },
      include: resourceInclude,
    });

    await tx.user.update({
      where: { id: req.user.id },
      data: {
        storageUsedBytes: {
          increment: BigInt(actualSize),
        },
      },
    });

    // Queue PDF indexing.
    if (
      resource.fileType === 'PDF' &&
      req.body.enableAiIndexing
    ) {
      await tx.documentProcessingJob.create({
        data: {
          resourceId: resource.id,
          versionId: version.id,
          status: 'QUEUED',
        },
      });
    }

    return updatedRes;
  });

  res.json({
    success: true,
    data: {
      resource: updated,
      duplicateNotice: duplicateMatch
        ? {
            id: duplicateMatch.id,
            title: duplicateMatch.title,
          }
        : null,
    },
  });
});

// --------------------------------------------------
// UPLOAD NEW RESOURCE VERSION
// --------------------------------------------------

export const uploadNewVersion = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);

  const existing = await prisma.resource.findUnique({
    where: { id: resourceId },
  });

  if (
    !existing ||
    existing.ownerId !== req.user.id ||
    existing.status === 'REMOVED'
  ) {
    throw new AppError(
      'Resource not found or unauthorized',
      404,
      'RESOURCE_NOT_FOUND'
    );
  }

  const { filename, mimeType, fileSize, changeNote } = req.body;

  const { safeFilename } = validateFileMetadata({
    filename,
    mimeType,
    fileSize,
  });

  const newKey = generateStorageKey(
    req.user.id,
    safeFilename
  );

  const uploadTarget = await getSignedUploadTarget({
    resourceId: existing.id,
    storageKey: newKey,
    mimeType,
  });

  if (uploadTarget.provider === 'local') {
    uploadTarget.uploadUrl =
      `${uploadTarget.uploadUrl}?versionKey=${encodeURIComponent(newKey)}`;
  }

  res.status(201).json({
    success: true,
    data: {
      versionStorageKey: newKey,
      changeNote: changeNote || null,
      uploadTarget,
    },
  });
});

// --------------------------------------------------
// COMPLETE NEW VERSION + QUEUE PDF INDEXING
// --------------------------------------------------

export const completeNewVersion = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);

  const existing = await prisma.resource.findUnique({
    where: { id: resourceId },
  });

  if (
    !existing ||
    existing.ownerId !== req.user.id ||
    existing.status === 'REMOVED'
  ) {
    throw new AppError(
      'Resource not found or unauthorized',
      404,
      'RESOURCE_NOT_FOUND'
    );
  }

  const { versionStorageKey, changeNote, fileSize } = req.body;

  if (
    !versionStorageKey ||
    !versionStorageKey.startsWith(`resources/${req.user.id}/`)
  ) {
    throw new AppError(
      'Invalid version storage key',
      400,
      'INVALID_STORAGE_KEY'
    );
  }

  const localInfo = await computeLocalFileHash(
    versionStorageKey
  ).catch(() => null);

  const actualSize =
    localInfo?.fileSize ||
    Number(fileSize || existing.fileSize);

  const sha256Hash = localInfo?.sha256Hash || null;
  const nextVersion = existing.currentVersion + 1;

  const { updatedResource, saversCount } =
    await prisma.$transaction(async (tx) => {
      const version = await tx.resourceVersion.create({
        data: {
          resourceId: existing.id,
          versionNumber: nextVersion,
          storageKey: versionStorageKey,
          fileSize: BigInt(actualSize),
          sha256Hash,
          changeNote:
            changeNote || `Updated to v${nextVersion}`,
        },
      });

      const updated = await tx.resource.update({
        where: { id: existing.id },
        data: {
          storageKey: versionStorageKey,
          fileSize: BigInt(actualSize),
          sha256Hash,
          currentVersion: nextVersion,
        },
        include: resourceInclude,
      });

      // Every new PDF version receives a separate indexing job.
      if (existing.fileType === 'PDF') {
        await tx.documentProcessingJob.create({
          data: {
            resourceId: existing.id,
            versionId: version.id,
            status: 'QUEUED',
          },
        });
      }

      const savers = await tx.savedResource.findMany({
        where: {
          resourceId: existing.id,
          userId: { not: req.user.id },
        },
        select: { userId: true },
      });

      if (savers.length > 0) {
        await tx.notification.createMany({
          data: savers.map((s) => ({
            userId: s.userId,
            type: 'RESOURCE_VERSION_UPDATE',
            title: 'Saved Resource Updated',
            message:
              `"${existing.title}" has been updated to v${nextVersion}` +
              `${changeNote ? `: ${changeNote}` : '.'}`,
            link: `/resources/${existing.id}`,
          })),
        });
      }

      return {
        updatedResource: updated,
        saversCount: savers.length,
      };
    });

  res.json({
    success: true,
    data: {
      resource: updatedResource,
      notifiedSubscribers: saversCount,
    },
  });
});

// --------------------------------------------------
// LIST MY RESOURCES
// --------------------------------------------------

export const listMyResources = asyncHandler(async (req, res) => {
  const {
    q,
    fileType,
    folderId,
    subjectId,
    bookmarkedOnly,
  } = req.query;

  const userId = req.user.id;

  const ownedWhere = {
    ownerId: userId,
    status: { not: 'REMOVED' },
    ...(fileType
      ? { fileType: String(fileType).toUpperCase() }
      : {}),
    ...(folderId
      ? { folderId: Number.parseInt(folderId, 10) }
      : {}),
    ...(subjectId
      ? { subjectId: Number.parseInt(subjectId, 10) }
      : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: String(q) } },
            { description: { contains: String(q) } },
            { originalFilename: { contains: String(q) } },
            { tags: { contains: String(q) } },
          ],
        }
      : {}),
  };

  const [owned, savedRefs, bookmarks] = await Promise.all([
    prisma.resource.findMany({
      where: ownedWhere,
      include: resourceInclude,
      orderBy: { updatedAt: 'desc' },
    }),

    prisma.savedResource.findMany({
      where: {
        userId,
        ...(folderId
          ? { folderId: Number.parseInt(folderId, 10) }
          : {}),
        resource: {
          status: 'ACTIVE',
          visibility: {
            in: ['PUBLIC', 'COLLEGE', 'LINK'],
          },
          ...(fileType
            ? { fileType: String(fileType).toUpperCase() }
            : {}),
          ...(subjectId
            ? { subjectId: Number.parseInt(subjectId, 10) }
            : {}),
          ...(q
            ? {
                OR: [
                  { title: { contains: String(q) } },
                  { description: { contains: String(q) } },
                  { tags: { contains: String(q) } },
                ],
              }
            : {}),
        },
      },
      include: {
        folder: {
          select: { id: true, name: true },
        },
        resource: {
          include: resourceInclude,
        },
      },
      orderBy: { savedAt: 'desc' },
    }),

    prisma.bookmark.findMany({
      where: { userId },
      select: { resourceId: true },
    }),
  ]);

  const bookmarkedIds = new Set(
    bookmarks.map((b) => b.resourceId)
  );

  let ownedItems = owned.map((r) => ({
    ...r,
    isBookmarked: bookmarkedIds.has(r.id),
    isSavedReference: false,
  }));

  let savedItems = savedRefs.map((sr) => ({
    ...sr.resource,
    savedFolder: sr.folder,
    savedAt: sr.savedAt,
    hasUpdate:
      sr.resource.currentVersion > sr.lastSeenVersion,
    isBookmarked: bookmarkedIds.has(sr.resource.id),
    isSavedReference: true,
  }));

  if (bookmarkedOnly === 'true') {
    ownedItems = ownedItems.filter((i) => i.isBookmarked);
    savedItems = savedItems.filter((i) => i.isBookmarked);
  }

  res.json({
    success: true,
    data: {
      owned: ownedItems,
      saved: savedItems,
    },
  });
});

// --------------------------------------------------
// SHARED LIBRARY
// --------------------------------------------------

export const listSharedLibrary = asyncHandler(async (req, res) => {
  const {
    q,
    collegeId,
    departmentId,
    courseId,
    semesterNumber,
    subjectId,
    unitId,
    fileType,
    sort = 'recent',
    page = '1',
    limit = '12',
  } = req.query;

  const pageNum = Math.max(
    1,
    Number.parseInt(page, 10) || 1
  );

  const take = Math.min(
    50,
    Math.max(1, Number.parseInt(limit, 10) || 12)
  );

  const skip = (pageNum - 1) * take;

  const userCollegeIds = req.user
    ? (
        await prisma.collegeMembership.findMany({
          where: { userId: req.user.id },
          select: { collegeId: true },
        })
      ).map((m) => m.collegeId)
    : [];

  const visibilityClause =
    userCollegeIds.length > 0
      ? {
          OR: [
            { visibility: 'PUBLIC' },
            {
              visibility: 'COLLEGE',
              collegeId: { in: userCollegeIds },
            },
          ],
        }
      : { visibility: 'PUBLIC' };

  const where = {
    status: 'ACTIVE',
    AND: [
      visibilityClause,
      ...(collegeId
        ? [{ collegeId: Number.parseInt(collegeId, 10) }]
        : []),
      ...(subjectId
        ? [{ subjectId: Number.parseInt(subjectId, 10) }]
        : []),
      ...(unitId
        ? [{ unitId: Number.parseInt(unitId, 10) }]
        : []),
      ...(fileType
        ? [{ fileType: String(fileType).toUpperCase() }]
        : []),
      ...(departmentId
        ? [{
            subject: {
              course: {
                departmentId: Number.parseInt(departmentId, 10),
              },
            },
          }]
        : []),
      ...(courseId
        ? [{
            subject: {
              courseId: Number.parseInt(courseId, 10),
            },
          }]
        : []),
      ...(semesterNumber
        ? [{
            subject: {
              semester: {
                number: Number.parseInt(semesterNumber, 10),
              },
            },
          }]
        : []),
      ...(q
        ? [{
            OR: [
              { title: { contains: String(q) } },
              { description: { contains: String(q) } },
              { originalFilename: { contains: String(q) } },
              { tags: { contains: String(q) } },
              { college: { name: { contains: String(q) } } },
              { subject: { name: { contains: String(q) } } },
            ],
          }]
        : []),
    ],
  };

  const orderBy =
    sort === 'popular'
      ? [
          { saveCount: 'desc' },
          { viewCount: 'desc' },
        ]
      : [{ createdAt: 'desc' }];

  const [items, total] = await Promise.all([
    prisma.resource.findMany({
      where,
      include: resourceInclude,
      orderBy,
      skip,
      take,
    }),

    prisma.resource.count({ where }),
  ]);

  res.json({
    success: true,
    data: {
      items,
      pagination: {
        page: pageNum,
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
      },
    },
  });
});

// --------------------------------------------------
// RESOURCE DETAILS
// --------------------------------------------------

export const getResourceDetails = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);

  const shareToken = req.query.shareToken
    ? String(req.query.shareToken)
    : undefined;

  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
    include: {
      ...resourceInclude,
      versions: {
        orderBy: { versionNumber: 'desc' },
      },
    },
  });

  await canUserAccessResource({
    resource,
    user: req.user,
    shareToken,
  });

  if (req.user) {
    await prisma.userActivity.create({
      data: {
        userId: req.user.id,
        resourceId: resource.id,
        action: 'OPEN_RESOURCE',
      },
    });

    await prisma.resource.update({
      where: { id: resource.id },
      data: {
        viewCount: { increment: 1 },
      },
    });
  }

  const [savedRecord, bookmarkRecord, ratingStats] =
    await Promise.all([
      req.user
        ? prisma.savedResource.findUnique({
            where: {
              userId_resourceId: {
                userId: req.user.id,
                resourceId: resource.id,
              },
            },
          })
        : null,

      req.user
        ? prisma.bookmark.findUnique({
            where: {
              userId_resourceId: {
                userId: req.user.id,
                resourceId: resource.id,
              },
            },
          })
        : null,

      prisma.resourceRating.aggregate({
        where: { resourceId: resource.id },
        _avg: { rating: true },
        _count: { rating: true },
      }),
    ]);

  res.json({
    success: true,
    data: {
      resource,
      isSaved: Boolean(savedRecord),
      isBookmarked: Boolean(bookmarkRecord),
      ratingSummary: {
        average: Number(
          (ratingStats._avg.rating || 0).toFixed(1)
        ),
        count: ratingStats._count.rating,
      },
    },
  });
});

// --------------------------------------------------
// STREAM / DOWNLOAD RESOURCE
// --------------------------------------------------

export const streamResourceFile = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);

  const shareToken = req.query.shareToken
    ? String(req.query.shareToken)
    : undefined;

  const downloadMode = req.query.download === 'true';

  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
  });

  await canUserAccessResource({
    resource,
    user: req.user,
    shareToken,
  });

  if (
    downloadMode &&
    !resource.allowDownload &&
    (!req.user || resource.ownerId !== req.user.id)
  ) {
    throw new AppError(
      'Owner has disabled downloads for this resource',
      403,
      'DOWNLOAD_DISABLED'
    );
  }

  const obj = await readObjectInfoAndStream({
    storageKey: resource.storageKey,
    mimeType: resource.mimeType,
    filename: resource.originalFilename,
  });

  if (obj.provider === 's3') {
    return res.redirect(obj.signedUrl);
  }

  res.setHeader('Content-Type', resource.mimeType);

  res.setHeader(
    'Content-Disposition',
    `${downloadMode ? 'attachment' : 'inline'}; filename="${resource.originalFilename}"`
  );

  res.setHeader('Cache-Control', 'private, no-store');

  fs.createReadStream(obj.filePath).pipe(res);
});

// --------------------------------------------------
// UPDATE RESOURCE DETAILS
// --------------------------------------------------

export const updateResource = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);

  const existing = await prisma.resource.findUnique({
    where: { id: resourceId },
  });

  if (
    !existing ||
    existing.ownerId !== req.user.id ||
    existing.status === 'REMOVED'
  ) {
    throw new AppError(
      'Resource not found or unauthorized',
      404,
      'RESOURCE_NOT_FOUND'
    );
  }

  const updated = await prisma.resource.update({
    where: { id: resourceId },
    data: req.body,
    include: resourceInclude,
  });

  res.json({
    success: true,
    data: { resource: updated },
  });
});

// --------------------------------------------------
// UPDATE RESOURCE VISIBILITY
// --------------------------------------------------

export const updateVisibility = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);

  const existing = await prisma.resource.findUnique({
    where: { id: resourceId },
  });

  if (
    !existing ||
    existing.ownerId !== req.user.id ||
    existing.status === 'REMOVED'
  ) {
    throw new AppError(
      'Resource not found or unauthorized',
      404,
      'RESOURCE_NOT_FOUND'
    );
  }

  if (
    req.body.visibility !== 'PRIVATE' &&
    req.body.uploaderDeclaredOk === false
  ) {
    throw new AppError(
      'You must confirm you have permission to share this material',
      400,
      'DECLARATION_REQUIRED'
    );
  }

  const updated = await prisma.resource.update({
    where: { id: resourceId },
    data: {
      visibility: req.body.visibility,
      ...(req.body.uploaderDeclaredOk !== undefined
        ? {
            uploaderDeclaredOk: req.body.uploaderDeclaredOk,
          }
        : {}),
    },
    include: resourceInclude,
  });

  res.json({
    success: true,
    data: { resource: updated },
  });
});

// --------------------------------------------------
// DELETE RESOURCE
// --------------------------------------------------

export const deleteResource = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);

  const existing = await prisma.resource.findUnique({
    where: { id: resourceId },
  });

  if (
    !existing ||
    (
      existing.ownerId !== req.user.id &&
      req.user.role !== 'SUPER_ADMIN'
    )
  ) {
    throw new AppError(
      'Resource not found or unauthorized',
      404,
      'RESOURCE_NOT_FOUND'
    );
  }

  await prisma.$transaction([
    prisma.resource.update({
      where: { id: resourceId },
      data: {
        status: 'REMOVED',
        visibility: 'PRIVATE',
      },
    }),

    prisma.shareLink.updateMany({
      where: { resourceId },
      data: { isActive: false },
    }),

    prisma.user.update({
      where: { id: existing.ownerId },
      data: {
        storageUsedBytes: {
          decrement: existing.fileSize,
        },
      },
    }),
  ]);

  await deleteObject(existing.storageKey).catch(() => {});

  res.json({
    success: true,
    message: 'Resource removed and access revoked',
  });
});

// --------------------------------------------------
// SAVE RESOURCE TO NOTEBOOK
// --------------------------------------------------

export const saveResource = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);

  const folderId = req.body.folderId
    ? Number.parseInt(req.body.folderId, 10)
    : null;

  const shareToken = req.body.shareToken
    ? String(req.body.shareToken)
    : undefined;

  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
  });

  await canUserAccessResource({
    resource,
    user: req.user,
    shareToken,
  });

  if (resource.ownerId === req.user.id) {
    throw new AppError(
      'You already own this resource in your personal notebook',
      400,
      'ALREADY_OWNER'
    );
  }

  const existingSave = await prisma.savedResource.findUnique({
    where: {
      userId_resourceId: {
        userId: req.user.id,
        resourceId,
      },
    },
  });

  if (existingSave) {
    return res.json({
      success: true,
      data: { saved: existingSave },
      message: 'Already saved',
    });
  }

  const saved = await prisma.$transaction(async (tx) => {
    const record = await tx.savedResource.create({
      data: {
        userId: req.user.id,
        resourceId,
        folderId,
        lastSeenVersion: resource.currentVersion,
      },
    });

    await tx.resource.update({
      where: { id: resourceId },
      data: {
        saveCount: { increment: 1 },
      },
    });

    return record;
  });

  res.status(201).json({
    success: true,
    data: { saved },
  });
});

// --------------------------------------------------
// REMOVE SAVED RESOURCE
// --------------------------------------------------

export const unsaveResource = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);

  const deleted = await prisma.savedResource.deleteMany({
    where: {
      userId: req.user.id,
      resourceId,
    },
  });

  if (deleted.count > 0) {
    await prisma.resource.updateMany({
      where: {
        id: resourceId,
        saveCount: { gt: 0 },
      },
      data: {
        saveCount: { decrement: 1 },
      },
    });
  }

  res.json({
    success: true,
    message: 'Removed from your saved notebook references',
  });
});

// --------------------------------------------------
// CREATE SHARE LINK
// --------------------------------------------------

export const createShareLink = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);

  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
  });

  if (
    !resource ||
    resource.ownerId !== req.user.id ||
    resource.status === 'REMOVED'
  ) {
    throw new AppError(
      'Resource not found or unauthorized',
      404,
      'RESOURCE_NOT_FOUND'
    );
  }

  const expiresInHours = Number.parseInt(
    req.body.expiresInHours,
    10
  );

  const expiresAt =
    !Number.isNaN(expiresInHours) && expiresInHours > 0
      ? new Date(
          Date.now() + expiresInHours * 60 * 60 * 1000
        )
      : null;

  const token = generateRandomToken(16);

  const link = await prisma.$transaction(async (tx) => {
    if (resource.visibility === 'PRIVATE') {
      await tx.resource.update({
        where: { id: resourceId },
        data: { visibility: 'LINK' },
      });
    }

    return tx.shareLink.create({
      data: {
        resourceId,
        createdBy: req.user.id,
        token,
        expiresAt,
      },
    });
  });

  res.status(201).json({
    success: true,
    data: { shareLink: link },
  });
});

// --------------------------------------------------
// ACCESS RESOURCE THROUGH SHARE TOKEN
// --------------------------------------------------

export const accessByShareToken = asyncHandler(async (req, res) => {
  const token = req.params.token;

  const link = await prisma.shareLink.findUnique({
    where: { token },
    include: {
      resource: {
        include: resourceInclude,
      },
    },
  });

  if (
    !link ||
    !link.isActive ||
    (link.expiresAt && link.expiresAt < new Date())
  ) {
    throw new AppError(
      'Share link is invalid or expired',
      404,
      'INVALID_SHARE_LINK'
    );
  }

  await canUserAccessResource({
    resource: link.resource,
    user: req.user,
    shareToken: token,
  });

  res.json({
    success: true,
    data: {
      resource: link.resource,
      shareToken: token,
    },
  });
});

// --------------------------------------------------
// TOGGLE BOOKMARK
// --------------------------------------------------

export const toggleBookmark = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);

  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
  });

  await canUserAccessResource({
    resource,
    user: req.user,
  });

  const existing = await prisma.bookmark.findUnique({
    where: {
      userId_resourceId: {
        userId: req.user.id,
        resourceId,
      },
    },
  });

  if (existing) {
    await prisma.bookmark.delete({
      where: { id: existing.id },
    });

    return res.json({
      success: true,
      data: { bookmarked: false },
    });
  }

  await prisma.bookmark.create({
    data: {
      userId: req.user.id,
      resourceId,
    },
  });

  return res.json({
    success: true,
    data: { bookmarked: true },
  });
});

// --------------------------------------------------
// LIST PAGE BOOKMARKS
// --------------------------------------------------

export const listPageBookmarks = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);

  const pageBookmarks = await prisma.resourcePageBookmark.findMany({
    where: {
      userId: req.user.id,
      resourceId,
    },
    orderBy: { pageNumber: 'asc' },
  });

  res.json({
    success: true,
    data: { pageBookmarks },
  });
});

// --------------------------------------------------
// ADD PAGE BOOKMARK
// --------------------------------------------------

export const addPageBookmark = asyncHandler(async (req, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);

  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
  });

  await canUserAccessResource({
    resource,
    user: req.user,
  });

  const bookmark = await prisma.resourcePageBookmark.create({
    data: {
      userId: req.user.id,
      resourceId,
      pageNumber: req.body.pageNumber,
      note: req.body.note || null,
    },
  });

  res.status(201).json({
    success: true,
    data: { pageBookmark: bookmark },
  });
});

// --------------------------------------------------
// DELETE PAGE BOOKMARK
// --------------------------------------------------

export const deletePageBookmark = asyncHandler(async (req, res) => {
  const bookmarkId = Number.parseInt(req.params.bookmarkId, 10);

  await prisma.resourcePageBookmark.deleteMany({
    where: {
      id: bookmarkId,
      userId: req.user.id,
    },
  });

  res.json({ success: true });
});
