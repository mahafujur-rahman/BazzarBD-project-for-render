import 'dotenv/config'

const REQUIRED_VARIABLES = [
  'MONGODB_URI',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
]

function parseBoolean(value, fallback, name) {
  if (value === undefined) return fallback
  if (value === 'true') return true
  if (value === 'false') return false
  throw new Error(`Environment variable ${name} must be true or false`)
}

function parsePositiveInteger(value, fallback, name) {
  if (value === undefined || value === '') return fallback
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`Environment variable ${name} must be a positive integer`)
  }

  return parsed
}

function parseNonNegativeInteger(value, fallback, name) {
  if (value === undefined || value === '') return fallback
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`Environment variable ${name} must be a non-negative integer`)
  }
  return parsed
}

function parseOrigins(value, fallback) {
  const raw = value || fallback
  const origins = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  if (!origins.length) {
    throw new Error('At least one CORS origin must be configured')
  }
  if (origins.includes('*')) {
    throw new Error('Wildcard CORS origins are not allowed')
  }

  for (const origin of origins) {
    try {
      const url = new URL(origin)
      if (url.origin !== origin) {
        throw new Error('Origin must not contain a path')
      }
    } catch {
      throw new Error(`Invalid CORS origin: ${origin}`)
    }
  }

  return origins
}

function parseSameSite(value) {
  const normalized = (value || 'strict').toLowerCase()
  if (!['strict', 'lax', 'none'].includes(normalized)) {
    throw new Error(
      'Environment variable COOKIE_SAMESITE must be strict, lax or none',
    )
  }
  return normalized
}

export function loadEnv(source = process.env) {
  const nodeEnv = source.NODE_ENV || 'development'
  const missing = REQUIRED_VARIABLES.filter(
    (key) => !source[key] || !source[key].trim(),
  )

  if (missing.length) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`,
    )
  }

  const port = parsePositiveInteger(source.PORT, 5000, 'PORT')
  const host = source.HOST || '0.0.0.0'
  const serverUrl =
    source.SERVER_URL || source.RENDER_EXTERNAL_URL || `http://localhost:${port}`
  const clientUrl = source.CLIENT_URL || 'http://localhost:5173'
  const corsOrigins = parseOrigins(source.CORS_ORIGINS, clientUrl)
  const cookieSecure =
    nodeEnv === 'production' ||
    parseBoolean(source.COOKIE_SECURE, false, 'COOKIE_SECURE')
  const sameSite = parseSameSite(source.COOKIE_SAMESITE)

  if (sameSite === 'none' && !cookieSecure) {
    throw new Error('COOKIE_SAMESITE=none requires Secure cookies')
  }

  return {
    nodeEnv,
    port,
    host,
    mongoUri: source.MONGODB_URI,
    accessSecret: source.JWT_ACCESS_SECRET,
    refreshSecret: source.JWT_REFRESH_SECRET,
    superAdmin: {
      loginCode: source.SUPER_ADMIN_LOGIN_CODE || '',
      password: source.SUPER_ADMIN_PASSWORD || '',
      jwtSecret: source.JWT_ACCESS_SECRET,
      accessTtl: '30m',
    },
    couponIdentitySecret: source.COUPON_IDENTITY_SECRET || source.JWT_REFRESH_SECRET,
    accessTtl: source.ACCESS_TOKEN_TTL || '15m',
    refreshDays: parsePositiveInteger(
      source.REFRESH_TOKEN_TTL_DAYS,
      30,
      'REFRESH_TOKEN_TTL_DAYS',
    ),
    emailVerificationMinutes: parsePositiveInteger(
      source.EMAIL_VERIFICATION_TOKEN_TTL_MINUTES,
      2,
      'EMAIL_VERIFICATION_TOKEN_TTL_MINUTES',
    ),
    resend: {
      apiKey: source.RESEND_API_KEY || '',
      from: source.RESEND_FROM || '',
    },
    clientUrl,
    serverUrl,
    corsOrigins,
    cookieSecure,
    cookieDomain: source.COOKIE_DOMAIN || undefined,
    cookiePath: source.COOKIE_PATH || '/api/v1/auth',
    cookieSameSite: sameSite,
    taxRatePercent: parseNonNegativeInteger(
      source.TAX_RATE_PERCENT,
      0,
      'TAX_RATE_PERCENT',
    ),
    csrfCookiePath: source.CSRF_COOKIE_PATH || '/',
    bodyLimit: source.REQUEST_BODY_LIMIT || '1mb',
    rateLimit: {
      windowMs: parsePositiveInteger(
        source.RATE_LIMIT_WINDOW_MS,
        15 * 60 * 1000,
        'RATE_LIMIT_WINDOW_MS',
      ),
      limit: parsePositiveInteger(
        source.RATE_LIMIT_MAX,
        300,
        'RATE_LIMIT_MAX',
      ),
    },
    cloudinary: {
      cloudName: source.CLOUDINARY_CLOUD_NAME,
      apiKey: source.CLOUDINARY_API_KEY,
      apiSecret: source.CLOUDINARY_API_SECRET,
    },
    sslCommerz: {
      storeId: source.SSLCOMMERZ_STORE_ID,
      storePassword: source.SSLCOMMERZ_STORE_PASSWORD,
      sandbox: source.SSLCOMMERZ_SANDBOX !== 'false',
      successUrl:
        source.SSLCOMMERZ_SUCCESS_URL ||
        `${serverUrl}/api/v1/payments/sslcommerz/success`,
      failUrl:
        source.SSLCOMMERZ_FAIL_URL ||
        `${serverUrl}/api/v1/payments/sslcommerz/fail`,
      cancelUrl:
        source.SSLCOMMERZ_CANCEL_URL ||
        `${serverUrl}/api/v1/payments/sslcommerz/cancel`,
      ipnUrl:
        source.SSLCOMMERZ_IPN_URL ||
        `${serverUrl}/api/v1/payments/sslcommerz/ipn`,
    },
  }
}

export const env = loadEnv()
