import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import { env } from '../config/env.js'

export function signAccessToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.accessSecret, {
    expiresIn: env.accessTtl,
  })
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.accessSecret)
}

export function signRefreshToken(user, familyId = crypto.randomUUID()) {
  return jwt.sign(
    {
      sub: user.id,
      familyId,
      jti: crypto.randomUUID(),
    },
    env.refreshSecret,
    {
    expiresIn: `${env.refreshDays}d`,
    },
  )
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, env.refreshSecret)
}
