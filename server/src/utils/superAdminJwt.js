import jwt from 'jsonwebtoken'

export function signSuperAdminToken(secret, ttl = '30m') {
  return jwt.sign(
    { sub: 'super-admin', type: 'super-admin' },
    secret,
    { expiresIn: ttl },
  )
}

export function verifySuperAdminToken(token, secret) {
  return jwt.verify(token, secret)
}
