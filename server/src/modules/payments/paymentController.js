import {
  confirmCodCollection,
  getPaymentStatus,
  initiatePayment,
  processPaymentCallback,
  reconcilePayment,
  retryPayment,
} from './paymentService.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { ApiResponse } from '../../utils/ApiResponse.js'
import { env } from '../../config/env.js'

function guestToken(req) {
  return (
    req.body?.guestAccessToken ||
    req.headers['x-guest-access-token'] ||
    req.query?.guestAccessToken
  )
}

export const initiateController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await initiatePayment({
      orderId: req.body.orderId,
      gateway: req.body.gateway,
      idempotencyKey: req.headers['idempotency-key'],
      guestAccessToken: guestToken(req),
      user: req.user,
    }),
    'Payment attempt created',
    201,
  ),
)

export const retryController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await retryPayment({
      paymentId: req.params.id,
      idempotencyKey: req.headers['idempotency-key'],
      guestAccessToken: guestToken(req),
      user: req.user,
    }),
    'Payment retry created',
    201,
  ),
)

export const statusController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await getPaymentStatus({
      paymentId: req.params.id,
      guestAccessToken: guestToken(req),
      user: req.user,
    }),
    'Payment status retrieved',
  ),
)

export const successCallbackController = asyncHandler(async (req, res) => {
  const attempt = await processPaymentCallback({
    callbackType: 'success',
    payload: req.body,
  })
  return res.redirect(
    `${env.clientUrl}/payment/success?attemptId=${attempt.attemptId}`,
  )
})

export const failCallbackController = asyncHandler(async (req, res) => {
  const attempt = await processPaymentCallback({
    callbackType: 'fail',
    payload: req.body,
  })
  return res.redirect(
    `${env.clientUrl}/payment/failed?attemptId=${attempt.attemptId}&reason=failed`,
  )
})

export const cancelCallbackController = asyncHandler(async (req, res) => {
  const attempt = await processPaymentCallback({
    callbackType: 'cancel',
    payload: req.body,
  })
  return res.redirect(
    `${env.clientUrl}/payment/failed?attemptId=${attempt.attemptId}&reason=cancelled`,
  )
})

export const ipnController = asyncHandler(async (req, res) => {
  const callbackType =
    req.body.status === 'VALID' || req.body.status === 'VALIDATED'
      ? 'success'
      : req.body.status === 'CANCELLED'
        ? 'cancel'
        : 'fail'
  const attempt = await processPaymentCallback({
    callbackType,
    payload: req.body,
  })
  return ApiResponse.send(res, { attemptId: attempt.attemptId }, 'IPN processed')
})

export const codConfirmController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await confirmCodCollection({
      orderId: req.params.id,
      actorId: req.user.id,
      note: req.body.note,
    }),
    'COD collection confirmed',
  ),
)

export const reconcileController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await reconcilePayment({
      paymentId: req.params.id,
      actorId: req.user.id,
      note: req.body.note,
    }),
    'Payment reconciliation updated',
  ),
)
