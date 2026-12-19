import 'dotenv/config';

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const env = Object.freeze({
  port: parsePositiveInt(process.env.PORT, 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',

  databaseUrl: process.env.DATABASE_URL || '',

  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',

  freeJournalLimit: parsePositiveInt(process.env.FREE_JOURNAL_LIMIT, 10),
  premiumPriceUsd: parsePositiveInt(process.env.PREMIUM_PRICE_USD, 5),
  premiumDurationDays: parsePositiveInt(process.env.PREMIUM_DURATION_DAYS, 30),

  authRateLimitWindowMs: parsePositiveInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  authLoginRateLimitMax: parsePositiveInt(process.env.AUTH_LOGIN_RATE_LIMIT_MAX, 20),
  authRegisterRateLimitMax: parsePositiveInt(process.env.AUTH_REGISTER_RATE_LIMIT_MAX, 10),

  uploadMaxSizeMb: parsePositiveInt(process.env.UPLOAD_MAX_SIZE_MB, 2),
  uploadMaxSizeBytes: parsePositiveInt(process.env.UPLOAD_MAX_SIZE_MB, 2) * 1024 * 1024,

  mailtrap: Object.freeze({
    host: process.env.MAILTRAP_HOST || '',
    port: parsePositiveInt(process.env.MAILTRAP_PORT, 2525),
    user: process.env.MAILTRAP_USER || '',
    pass: process.env.MAILTRAP_PASS || '',
    from: process.env.MAILTRAP_FROM || '"Asset Tracker Journal" <no-reply@assettracker.local>',
  }),
});

export function validateEnv() {
  const missing = [];
  if (!env.databaseUrl) missing.push('DATABASE_URL');
  if (!env.jwtSecret) missing.push('JWT_SECRET');

  if (missing.length > 0) {
    throw new Error(
      `Konfigurasi .env tidak lengkap. Variable wajib belum diisi: ${missing.join(', ')}`,
    );
  }

  if (env.jwtSecret.length < 32) {
    console.warn('[PERINGATAN KEAMANAN] JWT_SECRET sebaiknya minimal 32 karakter.');
  }
}
