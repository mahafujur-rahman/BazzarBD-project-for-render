import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import app from './app.js'
import { env } from './config/env.js'
import {
  connectDatabase,
  disconnectDatabase,
} from './config/db.js'
import { expireReservations } from './services/orderService.js'

function isMainModule() {
  return (
    Boolean(process.argv[1]) &&
    import.meta.url === pathToFileURL(resolve(process.argv[1])).href
  )
}

async function listen(appInstance, port, host) {
  return new Promise((resolveListen, rejectListen) => {
    const server = appInstance.listen(port, host)

    server.once('error', rejectListen)
    server.once('listening', () => {
      server.removeListener('error', rejectListen)
      resolveListen(server)
    })
  })
}

export async function gracefulShutdown(
  server,
  { disconnect = disconnectDatabase, logger = console } = {},
) {
  if (!server) return
  if (server.reservationCleanupTimer) {
    clearInterval(server.reservationCleanupTimer)
  }

  await new Promise((resolveClose, rejectClose) => {
    server.close((error) => {
      if (error) return rejectClose(error)
      return resolveClose()
    })
  })
  await disconnect()
  logger.info('Server shutdown complete')
}

export async function startServer(options = {}) {
  const appInstance = options.app || app
  const port = options.port ?? env.port
  const host = options.host ?? env.host
  const logger = options.logger || console
  const connect = options.connectDatabase || connectDatabase
  const disconnect = options.disconnectDatabase || disconnectDatabase
  const registerShutdownHandlers = options.registerShutdownHandlers !== false
  const cleanupReservations = options.cleanupReservations || expireReservations
  const cleanupInterval = options.reservationCleanupIntervalMs || 60_000

  try {
    await connect()
  } catch {
    logger.error('Database connection failed')
    throw new Error('Database connection failed')
  }

  let server
  try {
    server = await listen(appInstance, port, host)
  } catch {
    await disconnect()
    logger.error('HTTP server startup failed')
    throw new Error('HTTP server startup failed')
  }

  logger.info(`API listening on ${host}:${port}`)

  server.reservationCleanupTimer = setInterval(async () => {
    try {
      await cleanupReservations()
    } catch {
      logger.error('Reservation cleanup failed')
    }
  }, cleanupInterval)
  server.reservationCleanupTimer.unref?.()

  if (registerShutdownHandlers) {
    const shutdown = async () => {
      try {
        await gracefulShutdown(server, { disconnect, logger })
      } catch {
        logger.error('Graceful shutdown failed')
        process.exitCode = 1
      }
    }

    process.once('SIGTERM', shutdown)
    process.once('SIGINT', shutdown)
  }

  return server
}

if (isMainModule()) {
  startServer().catch(() => {
    process.exitCode = 1
  })
}
