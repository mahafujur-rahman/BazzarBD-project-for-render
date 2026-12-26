import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { Router } from 'express'
import { query } from 'express-validator'
import { ApiError } from '../src/utils/ApiError.js'
import { ApiResponse } from '../src/utils/ApiResponse.js'
import { asyncHandler } from '../src/utils/asyncHandler.js'
import { validateRequest } from '../src/middleware/validateRequest.js'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/test'
process.env.JWT_ACCESS_SECRET = 'test-access-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.CORS_ORIGINS = 'http://localhost:5173'

const [{ createApp }, { loadEnv }, { startServer, gracefulShutdown }] = await Promise.all([
  import('../src/app.js'),
  import('../src/config/env.js'),
  import('../src/server.js'),
])

async function startHttpServer(app) {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  return {
    server,
    baseUrl: `http://127.0.0.1:${address.port}`,
  }
}

async function closeHttpServer(server) {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
}

function createTestApp(options = {}) {
  const router = Router()
  router.get(
    '/async-error',
    asyncHandler(async () => {
      throw new ApiError(418, 'Test async error', 'TEST_ASYNC_ERROR')
    }),
  )
  router.get(
    '/unexpected-error',
    asyncHandler(async () => {
      const error = new Error('mongodb://user:password@secret-host/database')
      error.status = 500
      throw error
    }),
  )
  router.get('/bad-request', (_req, _res, next) => {
    const error = new Error('Invalid input')
    error.status = 400
    return next(error)
  })
  router.get(
    '/validation',
    query('email').isEmail(),
    validateRequest,
    (_req, res) => res.json({ success: true }),
  )

  return createApp({
    apiRouter: router,
    corsOrigins: ['http://localhost:5173'],
    readinessCheck: async () => true,
    rateLimitOptions: {
      windowMs: 60_000,
      limit: 100,
    },
    ...options,
  })
}

test('health and readiness use the standard success response', async () => {
  const app = createTestApp()
  const { server, baseUrl } = await startHttpServer(app)

  try {
    const health = await fetch(`${baseUrl}/api/v1/health`)
    assert.equal(health.status, 200)
    assert.deepEqual(await health.json(), {
      success: true,
      message: 'API is healthy',
      data: { status: 'ok' },
    })

    const readiness = await fetch(`${baseUrl}/api/v1/readiness`)
    assert.equal(readiness.status, 200)
    assert.deepEqual(await readiness.json(), {
      success: true,
      message: 'API is ready',
      data: { status: 'ready' },
    })
  } finally {
    await closeHttpServer(server)
  }
})

test('root URL returns a useful API status response', async () => {
  const app = createTestApp()
  const { server, baseUrl } = await startHttpServer(app)

  try {
    const response = await fetch(baseUrl)
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), {
      success: true,
      message: 'BazaarBD API is running',
      data: {
        service: 'BazaarBD API',
        status: 'ok',
        healthUrl: '/api/v1/health',
      },
    })
  } finally {
    await closeHttpServer(server)
  }
})

test('readiness returns a standard 503 response when unavailable', async () => {
  const app = createTestApp({
    readinessCheck: async () => false,
  })
  const { server, baseUrl } = await startHttpServer(app)

  try {
    const response = await fetch(`${baseUrl}/api/v1/readiness`)
    assert.equal(response.status, 503)
    assert.deepEqual(await response.json(), {
      success: false,
      message: 'Service is not ready',
      code: 'SERVICE_NOT_READY',
    })
  } finally {
    await closeHttpServer(server)
  }
})

test('unknown routes use the standard not-found response', async () => {
  const app = createTestApp()
  const { server, baseUrl } = await startHttpServer(app)

  try {
    const response = await fetch(`${baseUrl}/api/v1/unknown`)
    assert.equal(response.status, 404)
    const body = await response.json()
    assert.equal(body.success, false)
    assert.equal(body.code, 'ROUTE_NOT_FOUND')
    assert.match(body.message, /Route not found/)
  } finally {
    await closeHttpServer(server)
  }
})

test('asyncHandler sends ApiError through the error handler', async () => {
  const app = createTestApp()
  const { server, baseUrl } = await startHttpServer(app)

  try {
    const response = await fetch(`${baseUrl}/api/v1/async-error`)
    assert.equal(response.status, 418)
    assert.deepEqual(await response.json(), {
      success: false,
      message: 'Test async error',
      code: 'TEST_ASYNC_ERROR',
    })
  } finally {
    await closeHttpServer(server)
  }
})

test('generic HTTP errors map status codes and hide internal details', async () => {
  const app = createTestApp()
  const { server, baseUrl } = await startHttpServer(app)
  const originalConsoleError = console.error
  const loggedErrors = []
  console.error = (...args) => loggedErrors.push(args)

  try {
    const badRequest = await fetch(`${baseUrl}/api/v1/bad-request`)
    assert.equal(badRequest.status, 400)
    assert.deepEqual(await badRequest.json(), {
      success: false,
      message: 'Invalid input',
      code: 'BAD_REQUEST',
    })

    const unexpected = await fetch(`${baseUrl}/api/v1/unexpected-error`)
    assert.equal(unexpected.status, 500)
    const body = await unexpected.json()
    assert.deepEqual(body, {
      success: false,
      message: 'Internal server error',
      code: 'INTERNAL_SERVER_ERROR',
    })
    assert.doesNotMatch(JSON.stringify(body), /password|secret-host|mongodb/i)
    assert.equal(loggedErrors.length, 1)
    assert.equal(loggedErrors[0][0], 'API request failed')
    assert.equal(loggedErrors[0][1], 'GET /api/v1/unexpected-error')
    assert.match(loggedErrors[0][2].message, /mongodb:\/\/.*password.*secret-host/)
  } finally {
    console.error = originalConsoleError
    await closeHttpServer(server)
  }
})

test('ApiError serializes to the standard error response', () => {
  const error = new ApiError(422, 'Validation failed', {
    code: 'VALIDATION_FAILED',
    errors: [{ field: 'email', message: 'Invalid email' }],
  })

  assert.deepEqual(error.toJSON(), {
    success: false,
    message: 'Validation failed',
    code: 'VALIDATION_FAILED',
    errors: [{ field: 'email', message: 'Invalid email' }],
  })
})

test('ApiResponse creates the standard success response', () => {
  assert.deepEqual(ApiResponse.success({ status: 'ok' }, 'Ready'), {
    success: true,
    message: 'Ready',
    data: { status: 'ok' },
  })
})

test('validation failures return HTTP 422 field/message details', async () => {
  const app = createTestApp()
  const { server, baseUrl } = await startHttpServer(app)

  try {
    const response = await fetch(`${baseUrl}/api/v1/validation?email=bad`)
    assert.equal(response.status, 422)
    assert.deepEqual(await response.json(), {
      success: false,
      message: 'Validation failed',
      code: 'VALIDATION_FAILED',
      errors: [{ field: 'email', message: 'Invalid value' }],
    })
  } finally {
    await closeHttpServer(server)
  }
})

test('CORS rejects a disallowed origin', async () => {
  const app = createTestApp()
  const { server, baseUrl } = await startHttpServer(app)

  try {
    const response = await fetch(`${baseUrl}/api/v1/health`, {
      headers: { Origin: 'https://evil.example' },
    })
    assert.equal(response.status, 403)
    assert.equal(response.headers.get('access-control-allow-origin'), null)
    assert.equal((await response.json()).code, 'CORS_ORIGIN_NOT_ALLOWED')
  } finally {
    await closeHttpServer(server)
  }
})

test('CORS allows an exact allowlisted origin with credentials', async () => {
  const app = createTestApp()
  const { server, baseUrl } = await startHttpServer(app)

  try {
    const response = await fetch(`${baseUrl}/api/v1/health`, {
      headers: { Origin: 'http://localhost:5173' },
    })
    assert.equal(response.status, 200)
    assert.equal(
      response.headers.get('access-control-allow-origin'),
      'http://localhost:5173',
    )
    assert.equal(
      response.headers.get('access-control-allow-credentials'),
      'true',
    )
  } finally {
    await closeHttpServer(server)
  }
})

test('rate limiter returns the standard 429 response', async () => {
  const app = createTestApp({
    rateLimitOptions: {
      windowMs: 60_000,
      limit: 1,
    },
  })
  const { server, baseUrl } = await startHttpServer(app)

  try {
    assert.equal((await fetch(`${baseUrl}/api/v1/health`)).status, 200)
    const limited = await fetch(`${baseUrl}/api/v1/health`)
    assert.equal(limited.status, 429)
    assert.deepEqual(await limited.json(), {
      success: false,
      message: 'Too many requests',
      code: 'RATE_LIMIT_EXCEEDED',
    })
  } finally {
    await closeHttpServer(server)
  }
})

test('database startup failure prevents HTTP listening', async () => {
  let listenCalled = false
  const errors = []
  const fakeApp = {
    listen() {
      listenCalled = true
    },
  }

  await assert.rejects(
    startServer({
      app: fakeApp,
      connectDatabase: async () => {
        throw new Error('mongodb://user:password@secret-host/database')
      },
      disconnectDatabase: async () => {},
      registerShutdownHandlers: false,
      logger: {
        info() {},
        error(...args) {
          errors.push(args)
        },
      },
    }),
    /Database connection failed/,
  )

  assert.equal(listenCalled, false)
  assert.deepEqual(errors, [['Database connection failed']])
})

test('server schedules reservation cleanup and clears it during shutdown', async () => {
  let cleanupCalls = 0
  const server = await startServer({
    app: createApp(),
    port: 0,
    connectDatabase: async () => {},
    disconnectDatabase: async () => {},
    cleanupReservations: async () => { cleanupCalls += 1 },
    reservationCleanupIntervalMs: 10,
    registerShutdownHandlers: false,
    logger: { info() {}, error() {} },
  })
  await new Promise((resolve) => setTimeout(resolve, 35))
  assert.ok(cleanupCalls > 0)
  const completedCalls = cleanupCalls
  await gracefulShutdown(server, {
    disconnect: async () => {},
    logger: { info() {} },
  })
  await new Promise((resolve) => setTimeout(resolve, 25))
  assert.equal(cleanupCalls, completedCalls)
})

test('environment validation reports missing variables without values', () => {
  assert.throws(
    () => loadEnv({}),
    /Missing required environment variables: MONGODB_URI, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET/,
  )

  assert.throws(
    () =>
      loadEnv({
        MONGODB_URI: 'mongodb://localhost/test',
        JWT_ACCESS_SECRET: 'secret',
        JWT_REFRESH_SECRET: 'secret',
        CORS_ORIGINS: '*',
      }),
    /Wildcard CORS origins are not allowed/,
  )
})

test('environment uses portable local and deployment host defaults', () => {
  const config = loadEnv({
    MONGODB_URI: 'mongodb://127.0.0.1:27017/ecommerce?replicaSet=rs0',
    JWT_ACCESS_SECRET: 'access-secret',
    JWT_REFRESH_SECRET: 'refresh-secret',
  })

  assert.equal(config.host, '0.0.0.0')
  assert.equal(config.port, 5000)
  assert.equal(config.serverUrl, 'http://localhost:5000')
  assert.deepEqual(config.corsOrigins, ['http://localhost:5173'])

  const renderConfig = loadEnv({
    MONGODB_URI: 'mongodb+srv://example.mongodb.net/ecommerce',
    JWT_ACCESS_SECRET: 'access-secret',
    JWT_REFRESH_SECRET: 'refresh-secret',
    RENDER_EXTERNAL_URL: 'https://bazaarbd-api.onrender.com',
    CLIENT_URL: 'https://bazaarbd-shop.onrender.com',
  })

  assert.equal(renderConfig.serverUrl, 'https://bazaarbd-api.onrender.com')
  assert.equal(
    renderConfig.sslCommerz.successUrl,
    'https://bazaarbd-api.onrender.com/api/v1/payments/sslcommerz/success',
  )
})
