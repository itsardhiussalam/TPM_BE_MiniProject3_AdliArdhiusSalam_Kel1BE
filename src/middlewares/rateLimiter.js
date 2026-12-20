import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { sendError } from '../utils/responseHelper.js';

function buildLimiter({ max, message }) {
  return rateLimit({
    windowMs: env.authRateLimitWindowMs,
    max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      return sendError(res, {
        statusCode: ERROR_CODES.RATE_LIMIT_EXCEEDED.status,
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED.code,
        message: message || ERROR_CODES.RATE_LIMIT_EXCEEDED.message,
      });
    },
  });
}

export const loginRateLimiter = buildLimiter({
  max: env.authLoginRateLimitMax,
  message: 'Terlalu banyak percobaan login. Silakan coba beberapa menit lagi.',
});

export const registerRateLimiter = buildLimiter({
  max: env.authRegisterRateLimitMax,
  message: 'Terlalu banyak percobaan registrasi dari IP ini. Silakan coba lagi nanti.',
});
