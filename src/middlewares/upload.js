import multer from 'multer';
import { avatarMulter } from '../config/multer.js';
import { env } from '../config/env.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { AppError } from '../utils/AppError.js';

export function uploadAvatarMiddleware(req, res, next) {
  const handler = avatarMulter.single('avatar');

  handler(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(
            AppError.fromCode(
              ERROR_CODES.FILE_TOO_LARGE,
              `Ukuran file avatar melebihi batas maksimal ${env.uploadMaxSizeMb} MB.`,
            ),
          );
        }
        return next(
          AppError.fromCode(ERROR_CODES.VALIDATION_ERROR, `Upload gagal: ${err.message}`, [
            { field: 'avatar', message: err.message },
          ]),
        );
      }
      return next(err);
    }

    if (!req.file) {
      return next(AppError.fromCode(ERROR_CODES.FILE_REQUIRED));
    }

    return next();
  });
}
