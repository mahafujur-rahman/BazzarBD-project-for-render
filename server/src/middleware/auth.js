import User from '../models/User.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { verifyAccessToken } from '../utils/jwt.js'

export function createAuthenticate(dependencies = {}) {
  const UserModel = dependencies.UserModel || User
  const verifyToken = dependencies.verifyAccessToken || verifyAccessToken

  return asyncHandler(async (req, _res, next) => {
    const header = req.headers.authorization
    const token = header?.startsWith('Bearer ') ? header.slice(7) : null

    if (!token) {
      throw new ApiError(401, 'Authentication required')
    }

    let payload
    try {
      payload = verifyToken(token)
    } catch {
      throw new ApiError(401, 'Invalid or expired access token')
    }

    const user = await UserModel.findById(payload.sub).select('-passwordHash')
    if (!user || user.deletedAt) {
      throw new ApiError(401, 'User is unavailable')
    }
    if (user.status !== 'active') {
      throw new ApiError(403, 'Account is blocked')
    }

    req.auth = payload
    req.user = user
    return next()
  })
}

export const authenticate = createAuthenticate()

export function optionalAuthenticate(req, res, next) {
  if (!req.headers.authorization) return next()
  return authenticate(req, res, next)
}

export function authorizeRoles(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'))
    }
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'Insufficient permissions'))
    }
    return next()
  }
}

export const requireAuth = authenticate
export const requireRole = authorizeRoles
