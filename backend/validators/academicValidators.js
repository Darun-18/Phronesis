import { z } from 'zod';

const optionalTrimmedString = (max) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
    z.string().trim().max(max).nullable().optional()
  );

const optionalPositiveInt = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : v),
  z.coerce.number().int().positive().nullable().optional()
);

const optionalWebsite = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
  z
    .string()
    .trim()
    .max(255)
    .refine((val) => /^https?:\/\/.+/i.test(val), 'Website must start with http:// or https://')
    .nullable()
    .optional()
);

export const toggleActiveSchema = z.object({
  isActive: z.boolean(),
});

export const collegeCreateSchema = z.object({
  name: z.string().trim().min(2, 'Institution name must be at least 2 characters').max(200),
  shortCode: optionalTrimmedString(32),
  institutionType: z.enum(['UNIVERSITY', 'COLLEGE', 'INSTITUTE']).default('COLLEGE'),
  parentUniversityId: optionalPositiveInt,
  location: optionalTrimmedString(200),
  website: optionalWebsite,
  verificationStatus: z.enum(['PENDING', 'VERIFIED', 'REJECTED']).default('VERIFIED'),
  isActive: z.boolean().optional().default(true),
});

export const collegeUpdateSchema = collegeCreateSchema.partial();

export const departmentCreateSchema = z.object({
  collegeId: z.coerce.number().int().positive('College/University is required'),
  name: z.string().trim().min(2, 'Department name must be at least 2 characters').max(160),
  code: optionalTrimmedString(32),
  isActive: z.boolean().optional().default(true),
});

export const departmentUpdateSchema = z.object({
  collegeId: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2).max(160).optional(),
  code: optionalTrimmedString(32),
  isActive: z.boolean().optional(),
});

export const programmeCreateSchema = z.object({
  collegeId: z.coerce.number().int().positive('College/University is required'),
  departmentId: z.coerce.number().int().positive('Department is required'),
  name: z.string().trim().min(2, 'Programme name must be at least 2 characters').max(160),
  degreeType: z.string().trim().min(2, 'Degree type is required').max(64),
  durationYears: z.coerce.number().int().min(1).max(10).default(4),
  autoCreateSemesters: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
});

export const programmeUpdateSchema = z.object({
  collegeId: z.coerce.number().int().positive().optional(),
  departmentId: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2).max(160).optional(),
  degreeType: z.string().trim().min(2).max(64).optional(),
  durationYears: z.coerce.number().int().min(1).max(10).optional(),
  isActive: z.boolean().optional(),
});

export const courseCreateSchema = z.object({
  departmentId: z.coerce.number().int().positive('Department is required'),
  programmeId: z.coerce.number().int().positive('Programme is required'),
  name: z.string().trim().min(2, 'Course name must be at least 2 characters').max(160),
  code: optionalTrimmedString(32),
  isActive: z.boolean().optional().default(true),
});

export const courseUpdateSchema = z.object({
  departmentId: z.coerce.number().int().positive().optional(),
  programmeId: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2).max(160).optional(),
  code: optionalTrimmedString(32),
  isActive: z.boolean().optional(),
});

export const semesterCreateSchema = z.object({
  programmeId: z.coerce.number().int().positive('Programme is required'),
  number: z.coerce.number().int().min(1).max(16),
  label: z.string().trim().min(1, 'Semester label is required').max(64),
  isActive: z.boolean().optional().default(true),
});

export const semesterUpdateSchema = z.object({
  programmeId: z.coerce.number().int().positive().optional(),
  number: z.coerce.number().int().min(1).max(16).optional(),
  label: z.string().trim().min(1).max(64).optional(),
  isActive: z.boolean().optional(),
});

export const syllabusVersionCreateSchema = z.object({
  collegeId: z.coerce.number().int().positive('College/University is required'),
  programmeId: z.coerce.number().int().positive('Programme is required'),
  effectiveYear: z.coerce.number().int().min(1990).max(2100),
  title: z.string().trim().min(2, 'Syllabus title is required').max(120),
  isActive: z.boolean().optional().default(true),
});

export const syllabusVersionUpdateSchema = z.object({
  collegeId: z.coerce.number().int().positive().optional(),
  programmeId: z.coerce.number().int().positive().optional(),
  effectiveYear: z.coerce.number().int().min(1990).max(2100).optional(),
  title: z.string().trim().min(2).max(120).optional(),
  isActive: z.boolean().optional(),
});

export const subjectCreateSchema = z.object({
  courseId: z.coerce.number().int().positive('Course is required'),
  semesterId: z.coerce.number().int().positive('Semester is required'),
  syllabusVersionId: optionalPositiveInt,
  name: z.string().trim().min(2, 'Subject name must be at least 2 characters').max(160),
  code: optionalTrimmedString(32),
  isActive: z.boolean().optional().default(true),
});

export const subjectUpdateSchema = z.object({
  courseId: z.coerce.number().int().positive().optional(),
  semesterId: z.coerce.number().int().positive().optional(),
  syllabusVersionId: optionalPositiveInt,
  name: z.string().trim().min(2).max(160).optional(),
  code: optionalTrimmedString(32),
  isActive: z.boolean().optional(),
});

export const unitCreateSchema = z.object({
  subjectId: z.coerce.number().int().positive('Subject is required'),
  unitNumber: z.coerce.number().int().min(1).max(50),
  title: z.string().trim().min(2, 'Unit title is required').max(200),
  description: optionalTrimmedString(2000),
  isActive: z.boolean().optional().default(true),
});

export const unitUpdateSchema = z.object({
  subjectId: z.coerce.number().int().positive().optional(),
  unitNumber: z.coerce.number().int().min(1).max(50).optional(),
  title: z.string().trim().min(2).max(200).optional(),
  description: optionalTrimmedString(2000),
  isActive: z.boolean().optional(),
});
