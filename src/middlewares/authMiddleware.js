import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { AppError } from '../utils/AppError.js';
import { prisma } from '../utils/prismaClient.js';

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

export async function authMiddleware(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(AppError.fromCode(ERROR_CODES.TOKEN_MISSING));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(AppError.fromCode(ERROR_CODES.TOKEN_MISSING));
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch (error) {
      if (error?.name === 'TokenExpiredError') {
        return next(AppError.fromCode(ERROR_CODES.TOKEN_EXPIRED));
      }
      return next(AppError.fromCode(ERROR_CODES.TOKEN_INVALID));
    }

    const userId = Number(payload?.sub ?? payload?.userId);
    if (!Number.isInteger(userId) || userId < 1) {
      return next(AppError.fromCode(ERROR_CODES.TOKEN_INVALID));
    }

    // WAJIB ambil role terbaru langsung dari database, bukan hanya dari payload JWT
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: USER_SAFE_SELECT,
    });

    if (!user) {
      return next(AppError.fromCode(ERROR_CODES.TOKEN_INVALID, 'Akun pengguna tidak lagi terdaftar.'));
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}
