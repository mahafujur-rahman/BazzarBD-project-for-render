import crypto from 'crypto'
import { ApiError } from '../utils/ApiError.js'
import { env } from '../config/env.js'

export function createCsrfToken() {
  return crypto.randomBytes(32).toString('hex')
}

export function requireCsrf(req, _res, next) {
  const cookieToken = req.cookies.csrfToken
  const headerToken = req.headers['x-csrf-token']
  const isValidToken = (token) =>
    typeof token === 'string' && /^[a-f\d]{64}$/i.test(token)

  if (
    !isValidToken(cookieToken) ||
    !isValidToken(headerToken) ||
    !crypto.timingSafeEqual(
      Buffer.from(cookieToken, 'hex'),
      Buffer.from(headerToken, 'hex'),
    )
  ) {
    return next(new ApiError(403, 'CSRF validation failed'))
  }

  return next()
}

export function requireTrustedOrigin(req, _res, next) {
  const origin = req.headers.origin
  if (!origin || !env.corsOrigins.includes(origin)) {
    return next(new ApiError(403, 'Untrusted request origin'))
  }
  return next()
}
