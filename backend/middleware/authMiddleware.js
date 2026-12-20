
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/errors.js';

export const signAuthToken = (user) => {
  if (!env.jwtSecret) {
    throw new AppError(
      'JWT secret is not configured on server',
      500,
      'AUTH_CONFIG_ERROR'
    );
  }

  return jwt.sign(
    {
      sub: String(user.id),
      role: user.role,
    },
    env.jwtSecret,
    {
      expiresIn: env.jwtExpiresIn,
      algorithm: 'HS256',
    }
  );
};

// Cookie configuration
const getAuthCookieOptions = () => ({
  httpOnly: true,
  sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
  secure: env.nodeEnv === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/',
});

export const setAuthCookie = (res, token) => {
  res.cookie(
    env.cookieName,
    token,
    getAuthCookieOptions()
  );
};

export const clearAuthCookie = (res) => {
  const { maxAge, ...clearOptions } = getAuthCookieOptions();

  res.clearCookie(env.cookieName, clearOptions);
};

// Extract JWT from cookie or Authorization header
const extractToken = (req) => {
  if (req.cookies?.[env.cookieName]) {
    return req.cookies[env.cookieName];
  }

  const authHeader = req.headers.authorization;

  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  return null;
};

export const authenticateOptional = async (req, _res, next) => {
  const token = extractToken(req);

  if (!token || !env.jwtSecret) {
    req.user = null;
    return next();
  }

  let payload;

  try {
    payload = jwt.verify(token, env.jwtSecret, {
      algorithms: ['HS256'],
    });
  } catch {
    req.user = null;
    return next();
  }

  const subject = payload?.sub;

  if (
    typeof subject !== 'string' ||
    !/^[1-9]\d*$/.test(subject)
  ) {
    req.user = null;
    return next();
  }

  const userId = Number(subject);

  if (!Number.isSafeInteger(userId)) {
    req.user = null;
    return next();
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        emailVerified: true,
        aiCredits: true,
        storageUsedBytes: true,
        profileImage: true,
        bio: true,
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
      req.user = null;
      return next();
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const requireAuth = (req, res, next) => {
  authenticateOptional(req, res, (error) => {
    if (error) {
      return next(error);
    }

    if (!req.user) {
      return next(
        new AppError(
          'Authentication required',
          401,
          'UNAUTHORIZED'
        )
      );
    }

    return next();
  });
};

export const requireRole = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(
      new AppError(
        'Authentication required',
        401,
        'UNAUTHORIZED'
      )
    );
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new AppError(
        'Insufficient permissions for this action',
        403,
        'FORBIDDEN'
      )
    );
  }

  return next();
};
