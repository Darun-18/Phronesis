import { z } from 'zod';

export const ALLOWED_EXTENSIONS = ['pdf', 'ppt', 'pptx', 'doc', 'docx', 'jpg', 'jpeg', 'png', 'txt'];

export const createFolderSchema = z.object({
  name: z.string().trim().min(1, 'Folder name is required').max(120),
  parentId: z.coerce.number().int().positive().optional().nullable(),
});

export const renameFolderSchema = z.object({
  name: z.string().trim().min(1, 'Folder name is required').max(120),
  parentId: z.coerce.number().int().positive().optional().nullable(),
});

export const initUploadSchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  tags: z.string().trim().max(300).optional().nullable(),
  filename: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(3).max(120),
  fileSize: z.coerce.number().int().positive().max(50 * 1024 * 1024, 'Max file size is 50 MB'),
  folderId: z.coerce.number().int().positive().optional().nullable(),
  collegeId: z.coerce.number().int().positive().optional().nullable(),
  subjectId: z.coerce.number().int().positive().optional().nullable(),
  unitId: z.coerce.number().int().positive().optional().nullable(),
  allowDownload: z.boolean().optional().default(true),
  uploaderDeclaredOk: z.boolean().optional().default(true),
});

export const updateResourceSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  tags: z.string().trim().max(300).optional().nullable(),
  folderId: z.coerce.number().int().positive().optional().nullable(),
  subjectId: z.coerce.number().int().positive().optional().nullable(),
  unitId: z.coerce.number().int().positive().optional().nullable(),
  allowDownload: z.boolean().optional(),
});

export const visibilitySchema = z.object({
  visibility: z.enum(['PRIVATE', 'COLLEGE', 'PUBLIC', 'LINK']),
  uploaderDeclaredOk: z.boolean().optional(),
});

export const commentSchema = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty').max(2000),
  parentId: z.coerce.number().int().positive().optional().nullable(),
});

export const ratingSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  helpful: z.boolean().optional().default(true),
});

export const reportSchema = z.object({
  reason: z.enum([
    'INCORRECT_MATERIAL',
    'SPAM',
    'COPYRIGHT_VIOLATION',
    'INAPPROPRIATE_CONTENT',
    'MISLEADING_DESCRIPTION',
  ]),
  details: z.string().trim().max(2000).optional().nullable(),
});

export const pageBookmarkSchema = z.object({
  pageNumber: z.coerce.number().int().min(1).max(10000),
  note: z.string().trim().max(500).optional().nullable(),
});
