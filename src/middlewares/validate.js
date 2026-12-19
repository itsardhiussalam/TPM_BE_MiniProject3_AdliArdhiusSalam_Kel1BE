import { ERROR_CODES } from '../constants/errorCodes.js';
import { AppError } from '../utils/AppError.js';

function formatZodIssues(issues = [], fallbackField = 'input') {
  return issues.map((issue) => ({
    field: issue.path?.length ? issue.path.join('.') : fallbackField,
    message: issue.message || 'Nilai tidak valid.',
  }));
}

/**
 * Middleware validasi Zod khusus Express 5:
 * req.query bersifat read-only, sehingga hasil parsing WAJIB disimpan ke req.validated.
 */
export function validate(schemas = {}) {
  return (req, _res, next) => {
    const validated = {
      body: req.body,
      query: {},
      params: {},
    };
    const details = [];

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        details.push(...formatZodIssues(result.error.issues, 'params'));
      } else {
        validated.params = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        details.push(...formatZodIssues(result.error.issues, 'query'));
      } else {
        validated.query = result.data;
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body ?? {});
      if (!result.success) {
        details.push(...formatZodIssues(result.error.issues, 'body'));
      } else {
        validated.body = result.data;
      }
    }

    if (details.length > 0) {
      return next(
        AppError.fromCode(ERROR_CODES.VALIDATION_ERROR, 'Data input tidak valid.', details),
      );
    }

    req.validated = validated;
    return next();
  };
}
