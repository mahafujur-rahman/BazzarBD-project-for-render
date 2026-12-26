import { ERROR_CODES } from './constants.js'

export class ApiError extends Error {
  constructor(statusCode, message, options = {}) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode

    if (Array.isArray(options)) {
      this.code = ERROR_CODES.VALIDATION_FAILED
      this.errors = options
      return
    }

    if (typeof options === 'string') {
      this.code = options
      return
    }

    this.code =
      options.code ||
      {
        400: ERROR_CODES.BAD_REQUEST,
        401: ERROR_CODES.UNAUTHORIZED,
        403: ERROR_CODES.FORBIDDEN,
        404: ERROR_CODES.NOT_FOUND,
        409: ERROR_CODES.CONFLICT,
        422: ERROR_CODES.VALIDATION_FAILED,
        429: ERROR_CODES.TOO_MANY_REQUESTS,
        502: ERROR_CODES.BAD_GATEWAY,
        503: ERROR_CODES.SERVICE_UNAVAILABLE,
      }[statusCode] ||
      ERROR_CODES.INTERNAL_SERVER_ERROR
    if (options.errors) this.errors = options.errors
  }

  toJSON() {
    const response = {
      success: false,
      message: this.message,
      code: this.code,
    }
    if (this.errors) response.errors = this.errors
    return response
  }
}
