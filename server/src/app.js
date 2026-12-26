import express from 'express'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import morgan from 'morgan'
import { env } from './config/env.js'
import { createCorsMiddleware } from './config/cors.js'
import { isDatabaseReady } from './config/db.js'
import apiRouter from './routes/index.js'
import { errorHandler } from './middleware/errorHandler.js'
import { notFound } from './middleware/notFound.js'
import { createRateLimiter } from './middleware/rateLimiter.js'
import { localUploadsDirectory } from './config/localUploads.js'
import { ApiError } from './utils/ApiError.js'
import { ApiResponse } from './utils/ApiResponse.js'
import { asyncHandler } from './utils/asyncHandler.js'
import { ERROR_CODES } from './utils/constants.js'

export function createApp(options = {}) {
  const app = express()
  const corsOrigins = options.corsOrigins || env.corsOrigins
  const bodyLimit = options.bodyLimit || env.bodyLimit
  const readinessCheck = options.readinessCheck || isDatabaseReady
  const rateLimitOptions = options.rateLimitOptions || env.rateLimit
  const routes = options.apiRouter || options.routes || apiRouter

  app.set('trust proxy', 1)
  app.use(helmet())
  app.use(morgan(':method :status :response-time ms'))
  app.use(
    '/uploads',
    (_req, res, next) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
      next()
    },
    express.static(options.uploadsDirectory || localUploadsDirectory, {
      dotfiles: 'deny',
      index: false,
      maxAge: env.nodeEnv === 'production' ? '1d' : 0,
    }),
  )
  app.use(createCorsMiddleware(corsOrigins))
  app.use(express.json({ limit: bodyLimit }))
  app.use(express.urlencoded({ extended: true, limit: bodyLimit }))
  app.use(cookieParser())
  app.use('/api/v1', createRateLimiter(rateLimitOptions))

  app.get(
    '/',
    (_req, res) =>
      ApiResponse.send(res, {
        service: 'BazaarBD API',
        status: 'ok',
        healthUrl: '/api/v1/health',
      }, 'BazaarBD API is running'),
  )

  app.get(
    '/api/v1/health',
    (_req, res) =>
      ApiResponse.send(res, { status: 'ok' }, 'API is healthy'),
  )

  app.get(
    '/api/v1/readiness',
    asyncHandler(async (_req, res) => {
      let ready
      try {
        ready = await readinessCheck()
      } catch {
        ready = false
      }
      if (!ready) {
        throw new ApiError(503, 'Service is not ready', {
          code: ERROR_CODES.SERVICE_NOT_READY,
        })
      }
      return ApiResponse.send(res, { status: 'ready' }, 'API is ready')
    }),
  )

  app.use('/api/v1', routes)
  app.use(notFound)
  app.use(errorHandler)

  return app
}

const app = createApp()

export default app
