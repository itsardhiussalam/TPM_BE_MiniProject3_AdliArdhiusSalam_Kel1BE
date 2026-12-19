import crypto from 'node:crypto';
import path from 'node:path';
import multer from 'multer';
import { env } from './env.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { AppError } from '../utils/AppError.js';
import { UPLOAD_DIR, ensureUploadDir } from '../utils/fileHelper.js';

ensureUploadDir();

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureUploadDir();
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.png';
    const userId = req.user?.id ?? 'unknown';
    const shortUuid = crypto.randomUUID().slice(0, 8);
    cb(null, `avatar-${userId}-${Date.now()}-${shortUuid}${safeExt}`);
  },
});

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const isValidExt = ALLOWED_EXTENSIONS.has(ext);
  const isValidMime = ALLOWED_MIME_TYPES.has(file.mimetype);

  if (!isValidExt || !isValidMime) {
    return cb(AppError.fromCode(ERROR_CODES.INVALID_FILE_TYPE));
  }
  return cb(null, true);
}

export const avatarMulter = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.uploadMaxSizeBytes,
    files: 1,
  },
});
