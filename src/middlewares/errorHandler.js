import multer from 'multer';
import { env } from '../config/env.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { AppError } from '../utils/AppError.js';
import { safeUnlink } from '../utils/fileHelper.js';
import { sendError } from '../utils/responseHelper.js';

export function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: ERROR_CODES.ROUTE_NOT_FOUND.status,
    code: ERROR_CODES.ROUTE_NOT_FOUND.code,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak terdaftar.`,
  });
}

// Express 5 membutuhkan tepat 4 parameter untuk error-handling middleware
// eslint-disable-next-line no-unused-vars
export async function errorHandler(err, req, res, _next) {
  // Auto cleanup file yang sudah sempat diunggah jika proses selanjutnya gagal
  if (req.file?.path) {
    await safeUnlink(req.file.path);
  }

  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return sendError(res, {
        statusCode: ERROR_CODES.FILE_TOO_LARGE.status,
        code: ERROR_CODES.FILE_TOO_LARGE.code,
        message: `Ukuran file avatar melebihi batas maksimal ${env.uploadMaxSizeMb} MB.`,
      });
    }
    return sendError(res, {
      statusCode: ERROR_CODES.VALIDATION_ERROR.status,
      code: ERROR_CODES.VALIDATION_ERROR.code,
      message: `Upload error: ${err.message}`,
    });
  }

  // Error JSON body malformed dari express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, {
      statusCode: ERROR_CODES.VALIDATION_ERROR.status,
      code: ERROR_CODES.VALIDATION_ERROR.code,
      message: 'Format JSON pada request body tidak valid.',
    });
  }

  // Error standar Prisma Client
  if (err?.code === 'P2002') {
    const target = Array.isArray(err?.meta?.target) ? err.meta.target.join(', ') : '';
    const isEmail = target.toLowerCase().includes('email');
    return sendError(res, {
      statusCode: 409,
      code: isEmail ? ERROR_CODES.EMAIL_ALREADY_EXISTS.code : 'RESOURCE_CONFLICT',
      message: isEmail
        ? ERROR_CODES.EMAIL_ALREADY_EXISTS.message
        : `Data duplikat pada field unik${target ? `: ${target}` : '.'}`,
    });
  }

  if (err?.code === 'P2025') {
    return sendError(res, {
      statusCode: ERROR_CODES.RESOURCE_NOT_FOUND.status,
      code: ERROR_CODES.RESOURCE_NOT_FOUND.code,
      message: ERROR_CODES.RESOURCE_NOT_FOUND.message,
    });
  }

  if (!env.isProduction) {
    console.error('[ERROR HANDLER]', err);
  }

  return sendError(res, {
    statusCode: ERROR_CODES.INTERNAL_SERVER_ERROR.status,
    code: ERROR_CODES.INTERNAL_SERVER_ERROR.code,
    message: env.isProduction
      ? ERROR_CODES.INTERNAL_SERVER_ERROR.message
      : err?.message || ERROR_CODES.INTERNAL_SERVER_ERROR.message,
  });
}
