import { ERROR_CODES } from '../constants/errorCodes.js';
import { AppError } from '../utils/AppError.js';

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(AppError.fromCode(ERROR_CODES.TOKEN_MISSING));
    }

    if (allowedRoles.includes(req.user.role)) {
      return next();
    }

    if (allowedRoles.length === 1 && allowedRoles[0] === 'ADMIN') {
      return next(AppError.fromCode(ERROR_CODES.ADMIN_REQUIRED));
    }

    if (req.user.role === 'ADMIN' && !allowedRoles.includes('ADMIN')) {
      return next(AppError.fromCode(ERROR_CODES.ADMIN_JOURNAL_FORBIDDEN));
    }

    if (allowedRoles.includes('PREMIUM') && req.user.role === 'FREE') {
      return next(AppError.fromCode(ERROR_CODES.PREMIUM_REQUIRED));
    }

    return next(
      AppError.fromCode(
        ERROR_CODES.OWNERSHIP_FORBIDDEN,
        'Anda tidak memiliki izin untuk mengakses resource ini.',
      ),
    );
  };
}

export function forbidAdminForJournal(req, _res, next) {
  if (!req.user) {
    return next(AppError.fromCode(ERROR_CODES.TOKEN_MISSING));
  }
  if (req.user.role === 'ADMIN') {
    return next(AppError.fromCode(ERROR_CODES.ADMIN_JOURNAL_FORBIDDEN));
  }
  return next();
}
