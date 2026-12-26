import { Router } from 'express'
import { body, param } from 'express-validator'
import {
  cancelCallbackController,
  failCallbackController,
  initiateController,
  ipnController,
  retryController,
  statusController,
  successCallbackController,
} from './paymentController.js'
import { optionalAuthenticate } from '../../middleware/auth.js'
import { validateRequest } from '../../middleware/validateRequest.js'
import { createRateLimiter } from '../../middleware/rateLimiter.js'

const router = Router()

router.post(
  '/initiate',
  optionalAuthenticate,
  [
    body('orderId').isMongoId(),
    body('gateway').isIn(['sslcommerz', 'cod']),
    body('guestAccessToken').optional().isString(),
  ],
  validateRequest,
  initiateController,
)

router.post(
  '/:id/retry',
  optionalAuthenticate,
  [
    param('id').isMongoId(),
    body('guestAccessToken').optional().isString(),
  ],
  validateRequest,
  retryController,
)

router.get(
  '/:id/status',
  optionalAuthenticate,
  [param('id').isMongoId()],
  validateRequest,
  statusController,
)

const callbackLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  limit: 60,
})

router.post(
  '/sslcommerz/success',
  callbackLimiter,
  [
    body('tran_id').isString().notEmpty(),
    body('status').isIn(['VALID', 'VALIDATED']),
    body('amount').isString().notEmpty(),
    body('currency').isString().notEmpty(),
    body('val_id').isString().notEmpty(),
  ],
  validateRequest,
  successCallbackController,
)

router.post(
  '/sslcommerz/fail',
  callbackLimiter,
  [
    body('tran_id').isString().notEmpty(),
    body('status').equals('FAILED'),
    body('amount').isString().notEmpty(),
    body('currency').isString().notEmpty(),
  ],
  validateRequest,
  failCallbackController,
)

router.post(
  '/sslcommerz/cancel',
  callbackLimiter,
  [
    body('tran_id').isString().notEmpty(),
    body('status').equals('CANCELLED'),
    body('amount').isString().notEmpty(),
    body('currency').isString().notEmpty(),
  ],
  validateRequest,
  cancelCallbackController,
)

router.post(
  '/sslcommerz/ipn',
  callbackLimiter,
  [
    body('tran_id').isString().notEmpty(),
    body('status').isIn(['VALID', 'VALIDATED', 'FAILED', 'CANCELLED']),
    body('amount').isString().notEmpty(),
    body('currency').isString().notEmpty(),
    body('val_id')
      .if(body('status').isIn(['VALID', 'VALIDATED']))
      .isString()
      .notEmpty(),
  ],
  validateRequest,
  ipnController,
)

export default router
