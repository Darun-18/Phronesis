import { z } from 'zod';

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
    email: z.string().trim().email('Valid email address is required').max(191),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password too long'),
    confirmPassword: z.string(),
    collegeId: z.coerce.number().int().positive().optional().nullable(),
    collegeName: z.string().trim().min(2).max(200).optional().nullable(),
    departmentId: z.coerce.number().int().positive().optional().nullable(),
    departmentName: z.string().trim().min(2).max(160).optional().nullable(),
    programmeId: z.coerce.number().int().positive().optional().nullable(),
    programmeName: z.string().trim().min(2).max(160).optional().nullable(),
    courseId: z.coerce.number().int().positive().optional().nullable(),
    currentSemester: z.coerce.number().int().min(1).max(16).default(1),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(10, 'Reset token is required'),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  bio: z.string().trim().max(1000).optional().nullable(),
  collegeId: z.coerce.number().int().positive().optional().nullable(),
  departmentId: z.coerce.number().int().positive().optional().nullable(),
  programmeId: z.coerce.number().int().positive().optional().nullable(),
  courseId: z.coerce.number().int().positive().optional().nullable(),
  currentSemester: z.coerce.number().int().min(1).max(16).optional(),
  collegeEmail: z.string().trim().email().max(191).optional().nullable(),
});
