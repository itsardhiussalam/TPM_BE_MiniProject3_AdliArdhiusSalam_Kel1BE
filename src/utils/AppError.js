export class AppError extends Error {
  constructor(statusCode, code, message, details = []) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = Array.isArray(details) ? details : [];
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }

  static fromCode(errorDef, messageOverride = undefined, details = []) {
    return new AppError(
      errorDef.status,
      errorDef.code,
      messageOverride ?? errorDef.message,
      details,
    );
  }
}
