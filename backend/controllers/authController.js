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

// Escape user-provided text before inserting it into email HTML.
const escapeHtml = (value = '') =>
  String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);

// Remove sensitive fields before sending user data to frontend.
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

// =====================================================
// REGISTER
// =====================================================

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

  const normalizedEmail = email.trim().toLowerCase();

  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existing) {
    throw new AppError(
      'An account with this email already exists',
      409,
      'EMAIL_EXISTS'
    );
  }

  // Validate academic hierarchy.
  let { resolvedCollegeId } = await validateAcademicSelection({
    collegeId,
    departmentId,
    programmeId,
    courseId,
  });

  // Handle custom college registration.
  if (!resolvedCollegeId && collegeName) {
    const trimmedName = collegeName.trim();

    const existingCollege = await prisma.college.findUnique({
      where: { name: trimmedName },
    });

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

  const freePlan = await prisma.plan.findUnique({
    where: { slug: 'free' },
  });

  // Create user and related records in one transaction.
  const user = await prisma.$transaction(async (tx) => {
    // The Free plan grants 100 one-time signup credits.
    const initialCredits = freePlan?.credits ?? 30;

    const created = await tx.user.create({
      data: {
        name,
        email: normalizedEmail,
        passwordHash,
        role: 'STUDENT',
        aiCredits: initialCredits,
      },
    });

    // Record the signup allocation in the credit ledger.
    await tx.aiCreditTransaction.create({
      data: {
        userId: created.id,
        delta: initialCredits,
        balanceAfter: initialCredits,
        reason: 'SIGNUP_BONUS',
        referenceId: `signup:${created.id}`,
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

    // Keep the legacy subscription record for compatibility.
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

  // Send verification email through Resend.
  const verifyUrl =
    `${env.clientOrigin}/verify-email?token=${encodeURIComponent(user.rawToken)}`;

  let emailSent = false;

  try {
    await sendEmail({
      to: normalizedEmail,
      subject: 'Verify your Smart College Notebook email',

      text: `
Welcome to Phronesis, ${name}!

Please verify your email using this link:
${verifyUrl}

This link expires in 24 hours.
      `,

      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;">
          <h2>Welcome to Phronesis</h2>
          <p><strong>Your Smart Notebook.</strong></p>
          <p>Hello ${escapeHtml(name)},</p>
          <p>Thank you for registering.</p>
          <p>Please verify your email address using the button below.</p>
          <p>
            <a href="${verifyUrl}"
               style="background:#172554;color:white;padding:12px 20px;
               text-decoration:none;border-radius:6px;display:inline-block;">
              Verify Email Address
            </a>
          </p>
          <p>This link expires in 24 hours.</p>
        </div>
      `,
    });

    emailSent = true;
  } catch (err) {
    console.error('Registration verification email failed:', {
      email: normalizedEmail,
      error: err.message,
    });
  }

  const fullUser = await prisma.user.findUnique({
    where: { id: user.created.id },
    include: {
      memberships: {
        where: { isPrimary: true },
        include: {
          college: true,
          department: true,
          programme: true,
          course: true,
        },
        take: 1,
      },
    },
  });

  // Do not create an authentication cookie before verification.
  res.status(201).json({
    success: true,
    message: emailSent
      ? 'Registration successful. Please check your email to verify your account.'
      : 'Registration successful, but the verification email could not be sent. Please use Resend Verification.',

    data: {
      user: sanitizeUser(fullUser),
      emailSent,

      ...(env.nodeEnv !== 'production'
        ? { devVerificationToken: user.rawToken }
        : {}),
    },
  });
});

// =====================================================
// LOGIN
// =====================================================

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const normalizedEmail = email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: {
      memberships: {
        where: { isPrimary: true },
        include: {
          college: true,
          department: true,
          programme: true,
          course: true,
        },
        take: 1,
      },
    },
  });

  if (!user || user.status !== 'ACTIVE') {
    throw new AppError(
      'Invalid email or password',
      401,
      'INVALID_CREDENTIALS'
    );
  }

  const valid = await bcrypt.compare(password, user.passwordHash);

  if (!valid) {
    throw new AppError(
      'Invalid email or password',
      401,
      'INVALID_CREDENTIALS'
    );
  }

  if (!user.emailVerified) {
    throw new AppError(
      'Please verify your email before logging in. Check your inbox for the verification link.',
      403,
      'EMAIL_NOT_VERIFIED'
    );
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

// =====================================================
// LOGOUT
// =====================================================

export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookie(res);

  res.json({
    success: true,
    message: 'Logged out successfully',
  });
});

// =====================================================
// GET LOGGED-IN USER
// =====================================================

export const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: {
      user: sanitizeUser(req.user),
    },
  });
});

// =====================================================
// VERIFY EMAIL
// =====================================================

export const verifyEmail = asyncHandler(async (req, res) => {
  const token = req.body.token || req.query.token;

  if (!token) {
    throw new AppError(
      'Verification token is required',
      400,
      'TOKEN_REQUIRED'
    );
  }

  const hashed = hashToken(String(token));

  const record = await prisma.emailVerificationToken.findUnique({
    where: { token: hashed },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw new AppError(
      'Verification link is invalid or expired',
      400,
      'INVALID_TOKEN'
    );
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerified: true },
    }),

    prisma.emailVerificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),

    prisma.emailVerificationToken.updateMany({
      where: {
        userId: record.userId,
        id: { not: record.id },
        usedAt: null,
      },
      data: { usedAt: new Date() },
    }),
  ]);

  res.json({
    success: true,
    message: 'Email verified successfully',
  });
});

// =====================================================
// RESEND VERIFICATION EMAIL
// =====================================================

export const resendVerification = asyncHandler(async (req, res) => {
  const normalizedEmail = req.body.email.trim().toLowerCase();

  const genericResponse = {
    success: true,
    message:
      'If an unverified account exists, a verification email will be sent.',
  };

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  // Do not reveal whether an account exists or is verified.
  if (!user || user.emailVerified || user.status !== 'ACTIVE') {
    return res.json(genericResponse);
  }

  const rawToken = generateRandomToken(24);

  // Invalidate previous tokens and create a new one.
  await prisma.$transaction(async (tx) => {
    await tx.emailVerificationToken.updateMany({
      where: {
        userId: user.id,
        usedAt: null,
      },
      data: {
        usedAt: new Date(),
      },
    });

    await tx.emailVerificationToken.create({
      data: {
        userId: user.id,
        token: hashToken(rawToken),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
  });

  const verifyUrl =
    `${env.clientOrigin}/verify-email?token=${encodeURIComponent(rawToken)}`;

  let emailSent = false;

  try {
    await sendEmail({
      to: normalizedEmail,
      subject: 'Verify your Phronesis email',

      text: `Please verify your email here: ${verifyUrl}`,

      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;">
          <h2>Smart College Notebook</h2>
          <p>Please verify your email address.</p>
          <p>
            <a href="${verifyUrl}"
               style="background:#172554;color:white;padding:12px 20px;
               text-decoration:none;border-radius:6px;display:inline-block;">
              Verify Email Address
            </a>
          </p>
          <p>This link expires in 24 hours.</p>
        </div>
      `,
    });

    emailSent = true;
  } catch (err) {
    console.error('Resend verification email failed:', {
      email: normalizedEmail,
      error: err.message,
    });
  }

  res.json({
    ...genericResponse,

    ...(env.nodeEnv !== 'production'
      ? {
          devVerificationToken: rawToken,
          emailSent,
        }
      : {}),
  });
});

// =====================================================
// FORGOT PASSWORD
// =====================================================

export const forgotPassword = asyncHandler(async (req, res) => {
  const normalizedEmail = req.body.email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  // Generic response prevents email enumeration.
  if (user && user.status === 'ACTIVE') {
    const rawToken = generateRandomToken(24);

    await prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: {
          userId: user.id,
          usedAt: null,
        },
        data: { usedAt: new Date() },
      });

      await tx.passwordResetToken.create({
        data: {
          userId: user.id,
          token: hashToken(rawToken),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
    });

    const resetUrl =
      `${env.clientOrigin}/reset-password?token=${encodeURIComponent(rawToken)}`;

    try {
      await sendEmail({
        to: normalizedEmail,
        subject: 'Reset your Phronesis password',

        text: `
Reset your password using this link:
${resetUrl}

This link expires in 1 hour.
        `,

        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;">
            <h2>Password Reset</h2>
            <p>We received a request to reset your password.</p>
            <p>
              <a href="${resetUrl}"
                 style="background:#172554;color:white;padding:12px 20px;
                 text-decoration:none;border-radius:6px;display:inline-block;">
                Reset Password
              </a>
            </p>
            <p>This link expires in 1 hour.</p>
            <p>If you did not request this, ignore this email.</p>
          </div>
        `,
      });
    } catch (err) {
      console.error('Password reset email failed:', {
        email: normalizedEmail,
        error: err.message,
      });
    }
  }

  res.json({
    success: true,
    message:
      'If an account exists for that email, a password reset link has been sent.',
  });
});

// =====================================================
// RESET PASSWORD
// =====================================================

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;

  const hashed = hashToken(token);

  const record = await prisma.passwordResetToken.findUnique({
    where: { token: hashed },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw new AppError(
      'Reset token is invalid or expired',
      400,
      'INVALID_TOKEN'
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    });

    await tx.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });

    await tx.passwordResetToken.updateMany({
      where: {
        userId: record.userId,
        id: { not: record.id },
        usedAt: null,
      },
      data: { usedAt: new Date() },
    });
  });

  res.json({
    success: true,
    message: 'Password has been reset. You may now sign in.',
  });
});

// =====================================================
// CHANGE PASSWORD
// =====================================================

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
  });

  if (!user) {
    throw new AppError(
      'User not found',
      404,
      'USER_NOT_FOUND'
    );
  }

  const valid = await bcrypt.compare(
    currentPassword,
    user.passwordHash
  );

  if (!valid) {
    throw new AppError(
      'Current password is incorrect',
      400,
      'INVALID_PASSWORD'
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);

  await prisma.user.update({
    where: { id: req.user.id },
    data: { passwordHash },
  });

  res.json({
    success: true,
    message: 'Password updated successfully',
  });
});