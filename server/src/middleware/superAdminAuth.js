import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { verifySuperAdminToken } from '../utils/superAdminJwt.js'
import { env } from '../config/env.js'

export function createSuperAdminAuthenticate(dependencies = {}) {
  const verifyToken =
    dependencies.verifyToken ||
    ((token) =>
      verifySuperAdminToken(token, dependencies.secret || env.superAdmin.jwtSecret))

  return asyncHandler(async (req, _res, next) => {
    const header = req.headers.authorization
    const token = header?.startsWith('Bearer ') ? header.slice(7) : null
    if (!token) {
      throw new ApiError(401, 'Super Admin authentication required')
    }

    let payload
    try {
      payload = verifyToken(token)
    } catch {
      throw new ApiError(401, 'Invalid or expired Super Admin token')
    }

    if (
      payload?.sub !== 'super-admin' ||
      payload?.type !== 'super-admin'
    ) {
      throw new ApiError(403, 'Super Admin access required')
    }

    req.superAdmin = payload
    return next()
  })
}

export const requireSuperAdmin = createSuperAdminAuthenticate()
