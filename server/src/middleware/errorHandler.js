import { ApiError } from '../utils/ApiError.js'
import { ERROR_CODES } from '../utils/constants.js'

const STATUS_ERROR_CODES = new Map([
  [400, ERROR_CODES.BAD_REQUEST],
  [401, ERROR_CODES.UNAUTHORIZED],
  [403, ERROR_CODES.FORBIDDEN],
  [404, ERROR_CODES.NOT_FOUND],
  [409, ERROR_CODES.CONFLICT],
  [422, ERROR_CODES.VALIDATION_FAILED],
  [429, ERROR_CODES.RATE_LIMIT_EXCEEDED],
  [502, ERROR_CODES.BAD_GATEWAY],
  [503, ERROR_CODES.SERVICE_UNAVAILABLE],
])

export function errorHandler(error, req, res, _next) {
  const requestedStatus =
    error instanceof ApiError ? error.statusCode : error.statusCode ?? error.status
  const statusCode =
    Number.isInteger(requestedStatus) &&
    requestedStatus >= 400 &&
    requestedStatus <= 599
      ? requestedStatus
      : 500
  const isInternalError = statusCode >= 500
  if (isInternalError && !(error instanceof ApiError)) {
    console.error('API request failed', `${req.method} ${req.path}`, error)
  }

  if (error instanceof ApiError) {
    return res.status(error.statusCode).json(error.toJSON())
  }

  const response = {
    success: false,
    message: isInternalError
      ? 'Internal server error'
      : error.message || 'Request failed',
    code:
      STATUS_ERROR_CODES.get(statusCode) ||
      (isInternalError
        ? ERROR_CODES.INTERNAL_SERVER_ERROR
        : ERROR_CODES.BAD_REQUEST),
  }

  if (statusCode === 422 && error.errors) {
    response.errors = error.errors
  }

  return res.status(statusCode).json(response)
}
