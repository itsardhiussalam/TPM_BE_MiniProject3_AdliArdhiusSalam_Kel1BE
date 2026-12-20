import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { sendUpgradeEmail } from '../config/mailer.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { AppError } from '../utils/AppError.js';
import { prisma } from '../utils/prismaClient.js';
import { sendSuccess } from '../utils/responseHelper.js';
import { USER_SAFE_SELECT } from '../utils/subscriptionHelper.js';

function generateOrderCode() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ATJ-${datePart}-${randomPart}`;
}

export async function getMyPayments(req, res, next) {
  try {
    const [payments, activePendingPayment] = await Promise.all([
      prisma.payment.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.payment.findFirst({
        where: { userId: req.user.id, status: 'PENDING' },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Riwayat pembayaran berhasil dimuat.',
      data: {
        payments,
        activePendingPayment,
        premiumPriceUsd: env.premiumPriceUsd,
        premiumDurationDays: env.premiumDurationDays,
        premiumExpiresAt:
          req.user.role === 'PREMIUM' ? req.user.premiumExpiresAt : null,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function createCheckout(req, res, next) {
  try {
    const { method } = req.validated.body;

    if (req.user.role === 'PREMIUM') {
      throw AppError.fromCode(
        ERROR_CODES.INVALID_PAYMENT_STATE,
        'Akun Anda saat ini masih berstatus PREMIUM aktif.',
      );
    }

    const payment = await prisma.$transaction(async (tx) => {
      const existingPending = await tx.payment.findFirst({
        where: { userId: req.user.id, status: 'PENDING' },
        select: { orderCode: true },
      });
      if (existingPending) {
        throw AppError.fromCode(
          ERROR_CODES.INVALID_PAYMENT_STATE,
          `Masih ada transaksi pending (${existingPending.orderCode}). Selesaikan atau batalkan terlebih dahulu.`,
        );
      }

      return tx.payment.create({
        data: {
          orderCode: generateOrderCode(),
          amount: env.premiumPriceUsd,
          method,
          status: 'PENDING',
          userId: req.user.id,
        },
      });
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Transaksi upgrade berhasil dibuat. Silakan konfirmasi pembayaran.',
      data: { payment },
    });
  } catch (error) {
    return next(error);
  }
}

export async function confirmPayment(req, res, next) {
  try {
    const { orderCode } = req.validated.params;

    const existing = await prisma.payment.findUnique({ where: { orderCode } });
    if (!existing) {
      throw AppError.fromCode(ERROR_CODES.RESOURCE_NOT_FOUND, 'Transaksi tidak ditemukan.');
    }
    if (existing.userId !== req.user.id) {
      throw AppError.fromCode(ERROR_CODES.OWNERSHIP_FORBIDDEN);
    }
    if (existing.status !== 'PENDING') {
      throw AppError.fromCode(
        ERROR_CODES.INVALID_PAYMENT_STATE,
        `Transaksi berstatus ${existing.status} tidak dapat dikonfirmasi.`,
      );
    }

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + env.premiumDurationDays * 24 * 60 * 60 * 1000,
    );

    const { payment, user } = await prisma.$transaction(async (tx) => {
      const claimed = await tx.payment.updateMany({
        where: {
          id: existing.id,
          userId: req.user.id,
          status: 'PENDING',
        },
        data: {
          status: 'PAID',
          paidAt: now,
        },
      });

      if (claimed.count === 0) {
        throw AppError.fromCode(
          ERROR_CODES.INVALID_PAYMENT_STATE,
          'Transaksi sudah diproses sebelumnya.',
        );
      }

      const [updatedPayment, updatedUser] = await Promise.all([
        tx.payment.findUnique({ where: { id: existing.id } }),
        tx.user.update({
          where: { id: req.user.id },
          data: {
            role: 'PREMIUM',
            premiumExpiresAt: expiresAt,
          },
          select: USER_SAFE_SELECT,
        }),
      ]);

      return { payment: updatedPayment, user: updatedUser };
    });

    const mailResult = await sendUpgradeEmail({
      to: user.email,
      name: user.name,
      orderCode: payment.orderCode,
      amountUsd: payment.amount,
      expiresAt: user.premiumExpiresAt,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Pembayaran berhasil dikonfirmasi. Akun Anda kini PREMIUM.',
      data: {
        user,
        payment,
        emailSent: Boolean(mailResult?.sent),
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function cancelPayment(req, res, next) {
  try {
    const { orderCode } = req.validated.params;

    const existing = await prisma.payment.findUnique({ where: { orderCode } });
    if (!existing) {
      throw AppError.fromCode(ERROR_CODES.RESOURCE_NOT_FOUND, 'Transaksi tidak ditemukan.');
    }
    if (existing.userId !== req.user.id) {
      throw AppError.fromCode(ERROR_CODES.OWNERSHIP_FORBIDDEN);
    }
    if (existing.status !== 'PENDING') {
      throw AppError.fromCode(
        ERROR_CODES.INVALID_PAYMENT_STATE,
        `Transaksi berstatus ${existing.status} tidak dapat dibatalkan.`,
      );
    }

    const payment = await prisma.$transaction(async (tx) => {
      const cancelled = await tx.payment.updateMany({
        where: {
          id: existing.id,
          userId: req.user.id,
          status: 'PENDING',
        },
        data: { status: 'FAILED' },
      });

      if (cancelled.count === 0) {
        throw AppError.fromCode(
          ERROR_CODES.INVALID_PAYMENT_STATE,
          'Transaksi sudah diproses sebelumnya.',
        );
      }

      return tx.payment.findUnique({ where: { id: existing.id } });
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Transaksi pending berhasil dibatalkan.',
      data: { payment },
    });
  } catch (error) {
    return next(error);
  }
}