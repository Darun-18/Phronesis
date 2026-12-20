
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/errors.js';

export const canUserAccessResource = async ({
  resource,
  user,
  shareToken,
}) => {
  if (!resource) {
    throw new AppError(
      'Resource not found',
      404,
      'RESOURCE_NOT_FOUND'
    );
  }

  const isStaff =
    Boolean(user) &&
    ['SUPER_ADMIN', 'MODERATOR'].includes(user.role);

  const isOwner = Boolean(
    user && resource.ownerId === user.id
  );

  if (resource.status === 'REMOVED') {
    throw new AppError(
      'This resource has been removed by its owner or moderation',
      410,
      'RESOURCE_REMOVED'
    );
  }

  if (resource.status === 'RESTRICTED' && !isStaff && !isOwner) {
    throw new AppError(
      'This resource has been restricted by moderation',
      403,
      'RESOURCE_RESTRICTED'
    );
  }

  if (resource.status === 'PENDING' && !isOwner && !isStaff) {
    throw new AppError(
      'Resource upload is not complete yet',
      404,
      'RESOURCE_NOT_READY'
    );
  }

  if (isOwner || isStaff) {
    return {
      allowed: true,
      reason: isOwner ? 'owner' : 'staff',
    };
  }

  if (resource.status !== 'ACTIVE') {
    throw new AppError(
      'Resource is not available',
      404,
      'RESOURCE_NOT_AVAILABLE'
    );
  }

  switch (resource.visibility) {
    case 'PRIVATE': {
      throw new AppError(
        'You do not have permission to access this private resource',
        403,
        'FORBIDDEN'
      );
    }

    case 'PUBLIC': {
      if (!user) {
        throw new AppError(
          'Sign in to access shared library resources',
          401,
          'UNAUTHORIZED'
        );
      }

      return {
        allowed: true,
        reason: 'public',
      };
    }

    case 'COLLEGE': {
      if (!user) {
        throw new AppError(
          'Sign in with your college membership to access this resource',
          401,
          'UNAUTHORIZED'
        );
      }

      if (!resource.collegeId) {
        throw new AppError(
          'This resource has no associated college',
          403,
          'COLLEGE_ACCESS_NOT_CONFIGURED'
        );
      }

      const membership = await prisma.collegeMembership.findFirst({
        where: {
          userId: user.id,
          collegeId: resource.collegeId,
        },
        select: {
          id: true,
        },
      });

      if (!membership) {
        throw new AppError(
          'This resource is restricted to members of its college',
          403,
          'COLLEGE_ONLY'
        );
      }

      return {
        allowed: true,
        reason: 'college',
      };
    }

    case 'LINK': {
      if (!shareToken || typeof shareToken !== 'string') {
        throw new AppError(
          'A valid share link token is required',
          403,
          'SHARE_TOKEN_REQUIRED'
        );
      }

      const link = await prisma.shareLink.findUnique({
        where: {
          token: shareToken,
        },
        select: {
          resourceId: true,
          isActive: true,
          expiresAt: true,
        },
      });

      if (
        !link ||
        link.resourceId !== resource.id ||
        !link.isActive ||
        (link.expiresAt && link.expiresAt <= new Date())
      ) {
        throw new AppError(
          'Share link is invalid or expired',
          403,
          'INVALID_SHARE_LINK'
        );
      }

      return {
        allowed: true,
        reason: 'share_link',
      };
    }

    default: {
      throw new AppError(
        'Access denied',
        403,
        'FORBIDDEN'
      );
    }
  }
};
