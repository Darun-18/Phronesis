import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { generateRandomToken, hashToken } from '../utils/crypto.js';
import { sendEmail } from '../services/emailService.js';
import { validateAcademicSelection } from '../services/academicValidationService.js';
import {
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
} from '../middleware/authMiddleware.js';

const sanitizeUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  status: user.status,
  emailVerified: user.emailVerified,
  aiCredits: user.aiCredits,
  storageUsedBytes: Number(user.storageUsedBytes || 0),
  profileImage: user.profileImage,
  bio: user.bio,
  membership: user.memberships?.[0] || null,
});

export const register = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    password,
    collegeId,
    collegeName,
    departmentId,
    programmeId,
    courseId,
    currentSemester,
  } = req.body;

  const normalizedEmail = email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  // Enforce active institutions and valid academic hierarchy before writing
  let { resolvedCollegeId } = await validateAcademicSelection({
    collegeId,
    departmentId,
    programmeId,
    courseId,
  });

  if (!resolvedCollegeId && collegeName) {
    const trimmedName = collegeName.trim();
    const existingCollege = await prisma.college.findUnique({ where: { name: trimmedName } });
    if (existingCollege && !existingCollege.isActive) {
      throw new AppError(
        'Selected institution is currently inactive and cannot be chosen',
        400,
        'INACTIVE_INSTITUTION'
      );
    }
    const college =
      existingCollege ||
      (await prisma.college.create({
        data: {
          name: trimmedName,
          verificationStatus: 'PENDING',
          isActive: true,
        },
      }));
    resolvedCollegeId = college.id;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const freePlan = await prisma.plan.findUnique({ where: { slug: 'free' } });

  const user = await prisma.$transaction(async (tx) => {
    // Role is hardcoded to STUDENT; never allow user-supplied roles
    const created = await tx.user.create({
      data: {
        name,
        email: normalizedEmail,
        passwordHash,
        role: 'STUDENT',
        aiCredits: freePlan?.monthlyCredits ?? 10,
      },
    });

    if (resolvedCollegeId) {
      await tx.collegeMembership.create({
        data: {
          userId: created.id,
          collegeId: resolvedCollegeId,
          departmentId: departmentId || null,
          programmeId: programmeId || null,
          courseId: courseId || null,
          currentSemester: currentSemester || 1,
          isPrimary: true,
        },
      });
    }

    if (freePlan) {
      await tx.subscription.create({
        data: {
          userId: created.id,
          planId: freePlan.id,
          status: 'ACTIVE',
        },
      });
    }

    const rawToken = generateRandomToken(24);
    await tx.emailVerificationToken.create({
      data: {
        userId: created.id,
        token: hashToken(rawToken),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    await tx.folder.create({
      data: {
        userId: created.id,
        name: `Semester ${currentSemester || 1}`,
      },
    });

    return { created, rawToken };
  });

  const verifyUrl = `${env.clientOrigin}/verify-email?token=${user.rawToken}`;
  await sendEmail({
    to: normalizedEmail,
    subject: 'Verify your Smart College Notebook email',
    text: `Welcome to Smart College Notebook, ${name}! Verify your email here: ${verifyUrl}`,
    html: `<p>Welcome to <strong>Smart College Notebook</strong>, ${name}!</p><p><a href="${verifyUrl}">Verify Email Address</a></p>`,
  }).catch((err) => console.warn('Verification email send failed:', err.message));

  const fullUser = await prisma.user.findUnique({
    where: { id: user.created.id },
    include: {
      memberships: {
        where: { isPrimary: true },
        include: { college: true, department: true, programme: true, course: true },
        take: 1,
      },
    },
  });

  const token = signAuthToken(fullUser);
  setAuthCookie(res, token);

  res.status(201).json({
    success: true,
    data: {
      user: sanitizeUser(fullUser),
      ...(env.nodeEnv !== 'production' ? { devVerificationToken: user.rawToken } : {}),
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email.toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: {
      memberships: {
        where: { isPrimary: true },
        include: { college: true, department: true, programme: true, course: true },
        take: 1,
      },
    },
  });

  if (!user || user.status !== 'ACTIVE') {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const token = signAuthToken(user);
  setAuthCookie(res, token);

  res.json({
    success: true,
    data: {
      user: sanitizeUser(user),
    },
  });
});

export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookie(res);
  res.json({ success: true, message: 'Logged out successfully' });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: { user: sanitizeUser(req.user) },
  });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const token = req.body.token || req.query.token;
  if (!token) {
    throw new AppError('Verification token is required', 400, 'TOKEN_REQUIRED');
  }
  const hashed = hashToken(String(token));
  const record = await prisma.emailVerificationToken.findUnique({ where: { token: hashed } });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw new AppError('Verification link is invalid or expired', 400, 'INVALID_TOKEN');
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { emailVerified: true } }),
    prisma.emailVerificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
  ]);

  res.json({ success: true, message: 'Email verified successfully' });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const normalizedEmail = req.body.email.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

  // Always return neutral success message to prevent email enumeration
  if (user && user.status === 'ACTIVE') {
    const rawToken = generateRandomToken(24);
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token: hashToken(rawToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    const resetUrl = `${env.clientOrigin}/reset-password?token=${rawToken}`;
    await sendEmail({
      to: normalizedEmail,
      subject: 'Reset your Smart College Notebook password',
      text: `Reset your password within 1 hour: ${resetUrl}`,
      html: `<p>Click below to reset your password (expires in 1 hour):</p><p><a href="${resetUrl}">Reset Password</a></p>`,
    }).catch((err) => console.warn('Reset email failed:', err.message));
  }

  res.json({
    success: true,
    message: 'If an account exists for that email, a password reset link has been sent.',
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const hashed = hashToken(token);

  const record = await prisma.passwordResetToken.findUnique({ where: { token: hashed } });
  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw new AppError('Reset token is invalid or expired', 400, 'INVALID_TOKEN');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
    prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
  ]);

  res.json({ success: true, message: 'Password has been reset. You may now sign in.' });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_PASSWORD');
  }
  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.user.update({ where: { id: req.user.id }, data: { passwordHash } });
  res.json({ success: true, message: 'Password updated successfully' });
});
