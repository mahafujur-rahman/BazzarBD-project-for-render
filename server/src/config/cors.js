import cors from 'cors'
import { ApiError } from '../utils/ApiError.js'

export function createCorsOptions(allowedOrigins) {
  if (allowedOrigins.includes('*')) {
    throw new Error('Wildcard CORS origins are not allowed')
  }
  const allowlist = new Set(allowedOrigins)

  return {
    credentials: true,
    origin(origin, callback) {
      if (!origin || allowlist.has(origin)) {
        return callback(null, true)
      }

      return callback(
        new ApiError(403, 'CORS origin is not allowed', {
          code: 'CORS_ORIGIN_NOT_ALLOWED',
        }),
        false,
      )
    },
  }
}

export function createCorsMiddleware(allowedOrigins) {
  return cors(createCorsOptions(allowedOrigins))
}
