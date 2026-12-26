import { Router } from 'express'
import { body, param } from 'express-validator'
import {
  cancelOrderController,
  createOrderController,
  getOrderController,
  ordersController,
  trackOrderController,
} from '../controllers/orderController.js'
import { authenticate, authorizeRoles } from '../middleware/auth.js'
import { createRateLimiter } from '../middleware/rateLimiter.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { ApiError } from '../utils/ApiError.js'

const router = Router()

function requireVerifiedCustomer(req, _res, next) {
  if (req.user && req.user.emailVerified !== true) {
    return next(new ApiError(403, 'Please verify your email address before placing an order'))
  }
  return next()
}

const itemRules = [
  body('items').isArray({ min: 1 }),
  body('items.*.productId').isMongoId(),
  body('items.*.variantId').isMongoId(),
  body('items.*.quantity').isInt({ min: 1 }),
]

const addressRules = [
  body('address.recipientName').isString().notEmpty(),
  body('address.phone').isString().notEmpty(),
  body('address.email').optional().isEmail(),
  body('address.division').isString().notEmpty(),
  body('address.district').isString().notEmpty(),
  body('address.upazila').isString().notEmpty(),
  body('address.area').isString().notEmpty(),
  body('address.fullAddress').isString().notEmpty(),
]

const trackingRateLimiter = createRateLimiter({
  limit: 5,
  windowMs: 15 * 60 * 1000,
})
const trackingRules = [
  body('orderNumber').isString().trim().isLength({ min: 1, max: 80 }),
  body('email').isString().trim().isEmail(),
  body('phone').isString().trim().notEmpty(),
]

function addTrackingRoute(path) {
  router.post(
    path,
    trackingRateLimiter,
    trackingRules,
    validateRequest,
    trackOrderController,
  )
}

router.post(
  '/',
  authenticate,
  authorizeRoles('customer'),
  requireVerifiedCustomer,
  [
    ...itemRules,
    ...addressRules,
    body('paymentMethod').isIn(['cod', 'sslcommerz']),
    body('couponCode').optional().isString(),
  ],
  validateRequest,
  createOrderController,
)

router.get('/my-orders', authenticate, ordersController)
router.get('/:id', authenticate, [param('id').isMongoId()], validateRequest, getOrderController)
addTrackingRoute('/track')
router.post(
  '/:id/cancel',
  authenticate,
  [
    param('id').isMongoId(),
    body('action').optional().isIn(['cancel', 'return']),
    body('reason').optional().isString().trim().isLength({ max: 500 }),
  ],
  validateRequest,
  cancelOrderController,
)
addTrackingRoute('/guest/lookup')

export default router
