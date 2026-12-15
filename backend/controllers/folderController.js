import { prisma } from '../config/prisma.js';
import { AppError, asyncHandler } from '../utils/errors.js';

export const createFolder = asyncHandler(async (req, res) => {
  const { name, parentId } = req.body;
  if (parentId) {
    const parent = await prisma.folder.findFirst({
      where: { id: parentId, userId: req.user.id },
    });
    if (!parent) {
      throw new AppError('Parent folder not found', 404, 'FOLDER_NOT_FOUND');
    }
  }
  const folder = await prisma.folder.create({
    data: { userId: req.user.id, name, parentId: parentId || null },
  });
  res.status(201).json({ success: true, data: { folder } });
});

export const listFolders = asyncHandler(async (req, res) => {
  const folders = await prisma.folder.findMany({
    where: { userId: req.user.id },
    orderBy: [{ parentId: 'asc' }, { name: 'asc' }],
    include: {
      _count: { select: { resources: true, savedResources: true, children: true } },
    },
  });
  res.json({ success: true, data: { folders } });
});

export const renameFolder = asyncHandler(async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const existing = await prisma.folder.findFirst({ where: { id, userId: req.user.id } });
  if (!existing) {
    throw new AppError('Folder not found', 404, 'FOLDER_NOT_FOUND');
  }
  if (req.body.parentId === id) {
    throw new AppError('Folder cannot be its own parent', 400, 'INVALID_PARENT');
  }
  const folder = await prisma.folder.update({
    where: { id },
    data: {
      name: req.body.name,
      ...(req.body.parentId !== undefined ? { parentId: req.body.parentId } : {}),
    },
  });
  res.json({ success: true, data: { folder } });
});

export const deleteFolder = asyncHandler(async (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const existing = await prisma.folder.findFirst({ where: { id, userId: req.user.id } });
  if (!existing) {
    throw new AppError('Folder not found', 404, 'FOLDER_NOT_FOUND');
  }
  await prisma.folder.delete({ where: { id } });
  res.json({ success: true, message: 'Folder deleted' });
});
