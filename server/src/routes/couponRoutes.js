import { Router } from 'express'
import { body } from 'express-validator'
import { validateCouponController } from '../controllers/couponController.js'
import { optionalAuthenticate } from '../middleware/auth.js'
import { validateRequest } from '../middleware/validateRequest.js'

const router = Router()

router.post(
  '/validate',
  optionalAuthenticate,
  [
    body('code').isString().notEmpty(),
    body('subtotal').isFloat({ min: 0 }),
    body('guestPhone').optional().isString(),
  ],
  validateRequest,
  validateCouponController,
)

export default router
