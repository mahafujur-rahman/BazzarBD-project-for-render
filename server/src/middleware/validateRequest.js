import { validationResult } from 'express-validator'
import { ApiError } from '../utils/ApiError.js'
import { ERROR_CODES } from '../utils/constants.js'

export function validateRequest(req, _res, next) {
  const errors = validationResult(req)
  if (errors.isEmpty()) return next()

  return next(
    new ApiError(422, 'Validation failed', {
      code: ERROR_CODES.VALIDATION_FAILED,
      errors: errors.array().map(({ path, msg }) => ({
        field: path,
        message: msg,
      })),
    }),
  )
}
