import { safeUnlink } from '../utils/fileHelper.js';
import { prisma } from '../utils/prismaClient.js';
import { sendSuccess } from '../utils/responseHelper.js';
import { USER_SAFE_SELECT } from '../utils/subscriptionHelper.js';

export async function getMe(req, res) {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Profil pengguna berhasil dimuat.',
    data: { user: req.user },
  });
}

export async function updateMe(req, res, next) {
  try {
    const { name } = req.validated.body;

    if (name === req.user.name) {
      return sendSuccess(res, {
        statusCode: 200,
        message: 'Tidak ada perubahan pada nama profil.',
        data: { user: req.user },
      });
    }

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { name },
      select: USER_SAFE_SELECT,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Nama profil berhasil diperbarui.',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
}

export async function uploadMyAvatar(req, res, next) {
  try {
    const newAvatarPath = `/uploads/${req.file.filename}`;

    const current = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { avatarPath: true },
    });
    const oldAvatarPath = current?.avatarPath || null;

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { avatarPath: newAvatarPath },
      select: USER_SAFE_SELECT,
    });

    if (oldAvatarPath && oldAvatarPath !== newAvatarPath) {
      await safeUnlink(oldAvatarPath);
    }

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Foto profil berhasil diperbarui.',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteMyAvatar(req, res, next) {
  try {
    const current = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { avatarPath: true },
    });
    const oldAvatarPath = current?.avatarPath || null;

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { avatarPath: null },
      select: USER_SAFE_SELECT,
    });

    if (oldAvatarPath) {
      await safeUnlink(oldAvatarPath);
    }

    return sendSuccess(res, {
      statusCode: 200,
      message: oldAvatarPath
        ? 'Foto profil berhasil dihapus.'
        : 'Tidak ada foto profil yang perlu dihapus.',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
}