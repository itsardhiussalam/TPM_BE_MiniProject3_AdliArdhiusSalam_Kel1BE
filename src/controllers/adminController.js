import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { AppError } from '../utils/AppError.js';
import { safeUnlink } from '../utils/fileHelper.js';
import { prisma } from '../utils/prismaClient.js';
import { sendSuccess } from '../utils/responseHelper.js';
import { USER_SAFE_SELECT } from '../utils/subscriptionHelper.js';

const SALT_ROUNDS = 10;

async function syncAllExpiredPremiumUsers() {
  await prisma.user.updateMany({
    where: {
      role: 'PREMIUM',
      premiumExpiresAt: { lte: new Date() },
    },
    data: {
      role: 'FREE',
      premiumExpiresAt: null,
    },
  });
}

export async function listUsers(req, res, next) {
  try {
    await syncAllExpiredPremiumUsers();

    const { page, limit, search, role } = req.validated.query;
    const where = {};

    if (role) {
      where.role = role;
    }
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
      ];
    }

    const skip = (page - 1) * limit;

    const [total, totalNonAdminUsers, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.count({
        where: {
        role: { not: 'ADMIN' },
        },
    }),
    prisma.user.findMany({
        where,
        select: USER_SAFE_SELECT,
        orderBy: { id: 'asc' },
        skip,
        take: limit,
    }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return sendSuccess(res, {
    statusCode: 200,
    message: 'Daftar pengguna berhasil dimuat.',
    data: {
        users,
        totalNonAdminUsers,
        pagination: {
            total,
            page,
            limit,
            totalPages,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function renameUser(req, res, next) {
  try {
    const { id } = req.validated.params;
    const { name } = req.validated.body;

    const target = await prisma.user.findUnique({
      where: { id },
      select: USER_SAFE_SELECT,
    });
    if (!target) {
      throw AppError.fromCode(ERROR_CODES.RESOURCE_NOT_FOUND, 'Pengguna tidak ditemukan.');
    }
    if (target.role === 'ADMIN' && target.id !== req.user.id) {
      throw AppError.fromCode(
        ERROR_CODES.OWNERSHIP_FORBIDDEN,
        'Admin tidak diizinkan mengubah nama sesama ADMIN.',
      );
    }

    if (name === target.name) {
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Tidak ada perubahan pada nama pengguna.',
        data: { user: target },
      });
    }

    const user = await prisma.user.update({
      where: { id },
      data: { name },
      select: USER_SAFE_SELECT,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Nama pengguna berhasil diperbarui.',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
}

export async function resetUserPassword(req, res, next) {
  try {
    const { id } = req.validated.params;
    const { newPassword } = req.validated.body;

    const target = await prisma.user.findUnique({
      where: { id },
      select: USER_SAFE_SELECT,
    });
    if (!target) {
      throw AppError.fromCode(ERROR_CODES.RESOURCE_NOT_FOUND, 'Pengguna tidak ditemukan.');
    }
    if (target.role === 'ADMIN' && target.id !== req.user.id) {
      throw AppError.fromCode(
        ERROR_CODES.OWNERSHIP_FORBIDDEN,
        'Admin tidak diizinkan mereset password sesama ADMIN.',
      );
    }

    const hashedPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);

    const user = await prisma.user.update({
      where: { id },
      data: { password: hashedPassword },
      select: USER_SAFE_SELECT,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Password pengguna berhasil direset.',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateUserRole(req, res, next) {
  try {
    const { id } = req.validated.params;
    const { role } = req.validated.body;

    const target = await prisma.user.findUnique({
      where: { id },
      select: USER_SAFE_SELECT,
    });
    if (!target) {
      throw AppError.fromCode(ERROR_CODES.RESOURCE_NOT_FOUND, 'Pengguna tidak ditemukan.');
    }
    if (target.id === req.user.id) {
      throw AppError.fromCode(ERROR_CODES.ADMIN_SELF_MODIFICATION);
    }
    if (target.role === 'ADMIN') {
      throw AppError.fromCode(ERROR_CODES.INVALID_TARGET_ROLE);
    }

    const premiumExpiresAt =
      role === 'PREMIUM'
        ? new Date(Date.now() + env.premiumDurationDays * 24 * 60 * 60 * 1000)
        : null;

    const user = await prisma.user.update({
      where: { id },
      data: { role, premiumExpiresAt },
      select: USER_SAFE_SELECT,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: `Role pengguna berhasil diubah menjadi ${role}.`,
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteUser(req, res, next) {
  try {
    const { id } = req.validated.params;

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, avatarPath: true },
    });
    if (!target) {
      throw AppError.fromCode(ERROR_CODES.RESOURCE_NOT_FOUND, 'Pengguna tidak ditemukan.');
    }
    if (target.id === req.user.id) {
      throw AppError.fromCode(
        ERROR_CODES.ADMIN_SELF_MODIFICATION,
        'Admin tidak diizinkan menghapus akun dirinya sendiri.',
      );
    }
    if (target.role === 'ADMIN') {
      throw AppError.fromCode(
        ERROR_CODES.OWNERSHIP_FORBIDDEN,
        'Admin tidak diizinkan menghapus akun sesama ADMIN.',
      );
    }

    await prisma.user.delete({ where: { id: target.id } });

    const avatarDeleted = target.avatarPath
      ? await safeUnlink(target.avatarPath)
      : false;

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Pengguna berhasil dihapus.',
      data: {
        deletedUserId: target.id,
        avatarDeleted,
      },
    });
  } catch (error) {
    return next(error);
  }
}