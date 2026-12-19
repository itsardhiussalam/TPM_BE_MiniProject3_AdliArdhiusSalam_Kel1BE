export function sendSuccess(res, { statusCode = 200, message = 'Berhasil.', data = {} } = {}) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

export function sendError(
  res,
  { statusCode = 500, code = 'INTERNAL_SERVER_ERROR', message = 'Terjadi kesalahan server.', details = [] } = {},
) {
  return res.status(statusCode).json({
    success: false,
    code,
    message,
    details: Array.isArray(details) ? details : [],
  });
}
