import { rateLimit } from 'express-rate-limit'
import { ApiError } from '../utils/ApiError.js'
import { ERROR_CODES } from '../utils/constants.js'

export function createRateLimiter(options = {}) {
  const {
    windowMs = 15 * 60 * 1000,
    limit = 300,
    standardHeaders = 'draft-8',
    legacyHeaders = false,
  } = options

  return rateLimit({
    windowMs,
    limit,
    standardHeaders,
    legacyHeaders,
    handler(_req, _res, next) {
      return next(
        new ApiError(429, 'Too many requests', {
          code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
        }),
      )
    },
  })
}

export function createAuthRateLimiter({ limit = 10, windowMs = 15 * 60 * 1000 } = {}) {
  return createRateLimiter({ limit, windowMs })
}
