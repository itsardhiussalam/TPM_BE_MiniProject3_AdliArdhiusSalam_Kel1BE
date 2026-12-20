import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { sendWelcomeEmail } from '../config/mailer.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { AppError } from '../utils/AppError.js';
import { prisma } from '../utils/prismaClient.js';
import { sendSuccess } from '../utils/responseHelper.js';
import {
  USER_SAFE_SELECT,
  syncExpiredPremiumUser,
} from '../utils/subscriptionHelper.js';

const SALT_ROUNDS = 10;

function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn },
  );
}

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.validated.body;

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw AppError.fromCode(ERROR_CODES.EMAIL_ALREADY_EXISTS);
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role: 'FREE',
        premiumExpiresAt: null,
      },
      select: USER_SAFE_SELECT,
    });

    const token = signAccessToken(user);
    const mailResult = await sendWelcomeEmail({ to: user.email, name: user.name });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Registrasi berhasil.',
      data: {
        token,
        user,
        emailSent: Boolean(mailResult?.sent),
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.validated.body;

    const account = await prisma.user.findUnique({
      where: { email },
      select: {
        ...USER_SAFE_SELECT,
        password: true,
      },
    });

    if (!account) {
      throw AppError.fromCode(ERROR_CODES.INVALID_CREDENTIALS);
    }

    const passwordMatched = await bcrypt.compare(password, account.password);
    if (!passwordMatched) {
      throw AppError.fromCode(ERROR_CODES.INVALID_CREDENTIALS);
    }

    const { password: _removed, ...safeAccount } = account;
    const syncedUser = await syncExpiredPremiumUser(safeAccount);
    const token = signAccessToken(syncedUser);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Login berhasil.',
      data: {
        token,
        user: syncedUser,
      },
    });
  } catch (error) {
    return next(error);
  }
}