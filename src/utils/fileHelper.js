import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';

export const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');

export function ensureUploadDir() {
  if (!fsSync.existsSync(UPLOAD_DIR)) {
    fsSync.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

export function resolveSafeUploadPath(storedPathOrFilename) {
  if (!storedPathOrFilename || typeof storedPathOrFilename !== 'string') {
    return null;
  }
  if (storedPathOrFilename.includes('\0')) {
    return null;
  }

  const slashNormalized = storedPathOrFilename.trim().replace(/\\/g, '/');
  if (!slashNormalized) return null;

  const isUploadRelativeUrl = /^\/?uploads\//i.test(slashNormalized);
  const relativePart = slashNormalized.replace(/^\/?uploads\//i, '').trim();
  if (!relativePart) return null;

  const baseDir = path.resolve(UPLOAD_DIR);

  const candidate =
    isUploadRelativeUrl || !path.isAbsolute(slashNormalized)
      ? path.resolve(baseDir, relativePart)
      : path.resolve(slashNormalized);

  const relative = path.relative(baseDir, candidate);
  if (
    !relative ||
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    return null;
  }

  return candidate;
}

export async function safeUnlink(storedPathOrFilename) {
  const targetPath = resolveSafeUploadPath(storedPathOrFilename);
  if (!targetPath) return false;

  try {
    await fs.unlink(targetPath);
    return true;
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return false;
    }
    console.warn(`Gagal menghapus file upload (${targetPath}):`, error.message);
    return false;
  }
}
