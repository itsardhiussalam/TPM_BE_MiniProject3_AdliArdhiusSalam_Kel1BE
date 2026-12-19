import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';

export const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');

export function ensureUploadDir() {
  if (!fsSync.existsSync(UPLOAD_DIR)) {
    fsSync.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

/**
 * Resolve nama file / path "/uploads/..." secara aman agar kebal dari path traversal.
 * Mengembalikan null jika path keluar dari folder uploads/.
 */
export function resolveSafeUploadPath(storedPathOrFilename) {
  if (!storedPathOrFilename || typeof storedPathOrFilename !== 'string') {
    return null;
  }
  if (storedPathOrFilename.includes('\0')) {
    return null;
  }

  const normalized = storedPathOrFilename
    .replace(/\\/g, '/')
    .replace(/^\/?uploads\//i, '')
    .trim();

  if (!normalized) return null;

  // Jika input adalah path absolut di dalam UPLOAD_DIR (mis. req.file.path dari Multer)
  const candidate = path.isAbsolute(storedPathOrFilename)
    ? path.resolve(storedPathOrFilename)
    : path.resolve(UPLOAD_DIR, normalized);

  const relative = path.relative(UPLOAD_DIR, candidate);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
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
