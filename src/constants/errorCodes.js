export const ERROR_CODES = Object.freeze({
  // 400 Bad Request
  VALIDATION_ERROR: Object.freeze({
    code: 'VALIDATION_ERROR',
    status: 400,
    message: 'Data input tidak valid.',
  }),
  INVALID_FILE_TYPE: Object.freeze({
    code: 'INVALID_FILE_TYPE',
    status: 400,
    message: 'Format file tidak didukung. Gunakan .jpg, .jpeg, .png, atau .webp.',
  }),
  FILE_REQUIRED: Object.freeze({
    code: 'FILE_REQUIRED',
    status: 400,
    message: 'File avatar wajib diunggah pada field "avatar".',
  }),
  INVALID_PAYMENT_STATE: Object.freeze({
    code: 'INVALID_PAYMENT_STATE',
    status: 400,
    message: 'Status pembayaran tidak valid untuk tindakan ini.',
  }),
  ADMIN_SELF_MODIFICATION: Object.freeze({
    code: 'ADMIN_SELF_MODIFICATION',
    status: 400,
    message: 'Admin tidak diizinkan mengubah role dirinya sendiri.',
  }),
  INVALID_TARGET_ROLE: Object.freeze({
    code: 'INVALID_TARGET_ROLE',
    status: 400,
    message: 'Admin hanya dapat mengubah tier FREE <-> PREMIUM untuk akun non-ADMIN.',
  }),

  // 401 Unauthorized
  INVALID_CREDENTIALS: Object.freeze({
    code: 'INVALID_CREDENTIALS',
    status: 401,
    message: 'Email atau password salah.',
  }),
  TOKEN_MISSING: Object.freeze({
    code: 'TOKEN_MISSING',
    status: 401,
    message: 'Token autentikasi tidak ditemukan. Silakan login terlebih dahulu.',
  }),
  TOKEN_INVALID: Object.freeze({
    code: 'TOKEN_INVALID',
    status: 401,
    message: 'Token autentikasi tidak valid.',
  }),
  TOKEN_EXPIRED: Object.freeze({
    code: 'TOKEN_EXPIRED',
    status: 401,
    message: 'Sesi login telah kedaluwarsa. Silakan login kembali.',
  }),

  // 403 Forbidden
  OWNERSHIP_FORBIDDEN: Object.freeze({
    code: 'OWNERSHIP_FORBIDDEN',
    status: 403,
    message: 'Anda tidak memiliki hak akses ke data milik pengguna lain.',
  }),
  FREE_QUOTA_EXCEEDED: Object.freeze({
    code: 'FREE_QUOTA_EXCEEDED',
    status: 403,
    message: 'Kuota jurnal akun FREE sudah penuh. Upgrade ke PREMIUM untuk jurnal tanpa batas.',
  }),
  PREMIUM_REQUIRED: Object.freeze({
    code: 'PREMIUM_REQUIRED',
    status: 403,
    message: 'Fitur ini hanya tersedia untuk pengguna PREMIUM.',
  }),
  ADMIN_REQUIRED: Object.freeze({
    code: 'ADMIN_REQUIRED',
    status: 403,
    message: 'Endpoint ini hanya dapat diakses oleh ADMIN.',
  }),
  ADMIN_JOURNAL_FORBIDDEN: Object.freeze({
    code: 'ADMIN_JOURNAL_FORBIDDEN',
    status: 403,
    message: 'Akun ADMIN bersifat operasional murni dan tidak diizinkan mengakses jurnal, analytics, export CSV, maupun pembayaran.',
  }),

  // 404 Not Found
  RESOURCE_NOT_FOUND: Object.freeze({
    code: 'RESOURCE_NOT_FOUND',
    status: 404,
    message: 'Data tidak ditemukan.',
  }),
  ROUTE_NOT_FOUND: Object.freeze({
    code: 'ROUTE_NOT_FOUND',
    status: 404,
    message: 'Endpoint tidak terdaftar.',
  }),

  // 409 Conflict
  EMAIL_ALREADY_EXISTS: Object.freeze({
    code: 'EMAIL_ALREADY_EXISTS',
    status: 409,
    message: 'Email sudah terdaftar. Silakan gunakan email lain atau login.',
  }),

  // 413 Payload Too Large
  FILE_TOO_LARGE: Object.freeze({
    code: 'FILE_TOO_LARGE',
    status: 413,
    message: 'Ukuran file avatar melebihi batas maksimal 2 MB.',
  }),

  // 429 Too Many Requests
  RATE_LIMIT_EXCEEDED: Object.freeze({
    code: 'RATE_LIMIT_EXCEEDED',
    status: 429,
    message: 'Terlalu banyak percobaan. Silakan coba beberapa saat lagi.',
  }),

  // 500 Internal Server Error
  INTERNAL_SERVER_ERROR: Object.freeze({
    code: 'INTERNAL_SERVER_ERROR',
    status: 500,
    message: 'Terjadi kesalahan tak terduga pada server.',
  }),
});
