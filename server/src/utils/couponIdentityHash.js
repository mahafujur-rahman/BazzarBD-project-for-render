import crypto from 'crypto'
import { env } from '../config/env.js'

export function hashCouponIdentity(identity) {
  return crypto
    .createHmac('sha256', env.couponIdentitySecret)
    .update(String(identity))
    .digest('hex')
}
