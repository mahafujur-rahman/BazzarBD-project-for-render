import { ApiError } from '../utils/ApiError.js'
import { ERROR_CODES } from '../utils/constants.js'

export function notFound(_req, _res, next) {
  return next(
    new ApiError(404, 'Route not found', {
      code: ERROR_CODES.ROUTE_NOT_FOUND,
    }),
  )
}
