import { Router } from 'express'
import { body } from 'express-validator'
import { quoteController } from '../controllers/orderController.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { optionalAuthenticate } from '../middleware/auth.js'
import { ApiError } from '../utils/ApiError.js'

const router = Router()

function allowGuestOrCustomer(req, _res, next) {
  if (req.user && req.user.role !== 'customer') {
    return next(new ApiError(403, 'Only customers can request checkout quotes'))
  }
  return next()
}

router.post(
  '/quote',
  optionalAuthenticate,
  allowGuestOrCustomer,
  [
    body('items').isArray({ min: 1 }),
    body('items.*.productId').isMongoId(),
    body('items.*.variantId').isMongoId(),
    body('items.*.quantity').isInt({ min: 1 }),
    body('address.recipientName').isString().notEmpty(),
    body('address.phone').isString().notEmpty(),
    body('address.division').isString().notEmpty(),
    body('address.district').isString().notEmpty(),
    body('address.upazila').isString().notEmpty(),
    body('address.area').isString().notEmpty(),
    body('address.fullAddress').isString().notEmpty(),
    body('couponCode').optional().isString(),
  ],
  validateRequest,
  quoteController,
)

export default router
