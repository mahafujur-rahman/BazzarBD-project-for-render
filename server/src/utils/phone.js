export function normalizeBangladeshPhone(value) {
  const raw = String(value).trim()
  const normalized = raw.startsWith('+') ? raw : raw.replace(/\D/g, '')
  const digits = normalized.replace(/\D/g, '')
  const validPrefix = /^(013|014|015|016|017|018|019)\d{8}$/

  if (validPrefix.test(digits)) {
    return `+880${digits.slice(1)}`
  }

  if (/^880(13|14|15|16|17|18|19)\d{8}$/.test(digits)) {
    return `+${digits}`
  }

  throw new ApiError(
    422,
    'Phone must be a valid Bangladesh mobile number',
  )
}
import { ApiError } from './ApiError.js'

