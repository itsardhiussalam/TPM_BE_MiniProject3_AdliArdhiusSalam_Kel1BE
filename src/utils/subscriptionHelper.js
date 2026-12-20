import { prisma } from './prismaClient.js';

export const USER_SAFE_SELECT = Object.freeze({
  id: true,
  name: true,
  email: true,
  role: true,
  avatarPath: true,
  premiumExpiresAt: true,
  createdAt: true,
  updatedAt: true,
});

export function isPremiumExpired(user, now = new Date()) {
  if (!user || user.role !== 'PREMIUM' || !user.premiumExpiresAt) {
    return false;
  }

  const expiresAt =
    user.premiumExpiresAt instanceof Date
      ? user.premiumExpiresAt
      : new Date(user.premiumExpiresAt);

  return Number.isFinite(expiresAt.getTime()) && expiresAt.getTime() <= now.getTime();
}

export async function syncExpiredPremiumUser(user) {
  if (!isPremiumExpired(user)) {
    return user;
  }

  return prisma.user.update({
    where: { id: user.id },
    data: {
      role: 'FREE',
      premiumExpiresAt: null,
    },
    select: USER_SAFE_SELECT,
  });
}