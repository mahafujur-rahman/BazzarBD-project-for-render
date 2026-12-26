import crypto from 'crypto'
import mongoose from 'mongoose'
import Order from '../../models/Order.js'
import Payment from '../../models/Payment.js'
import { ApiError } from '../../utils/ApiError.js'
import { hashToken } from '../../utils/tokenHash.js'
import { env } from '../../config/env.js'
import { createSslCommerzProvider } from './providers/sslcommerz.provider.js'
import { applyRedemption } from '../../services/couponService.js'
import { createOrderStatusNotificationService } from '../../services/orderStatusNotificationService.js'
import { createOrderStatusHistoryEntry } from '../../utils/orderStatus.js'

function safeAttempt(attempt, redirectUrl) {
  return {
    attemptId: attempt.id,
    transactionId: attempt.transactionId,
    gateway: attempt.gateway,
    status: attempt.status,
    verificationStatus: attempt.verificationStatus,
    reconciliationStatus: attempt.reconciliationStatus,
    amount: attempt.amount,
    currency: attempt.currency,
    redirectUrl: redirectUrl || null,
  }
}

function generateTransactionId() {
  return `P${Date.now().toString(36)}${crypto.randomBytes(4).toString('hex')}`
}

function assertAuthorized(order, user, guestAccessToken) {
  if (user?.role === 'admin') return
  if (user?.id && order.user?.toString() === user.id) return
  if (
    !order.user &&
    guestAccessToken &&
    order.guestAccessTokenHash &&
    hashToken(guestAccessToken) === order.guestAccessTokenHash
  ) {
    return
  }
  throw new ApiError(403, 'Payment access denied')
}

function assertPayable(order, gateway, now) {
  if (order.paymentStatus === 'paid') {
    throw new ApiError(409, 'Order is already paid')
  }
  if (order.paymentMethod !== gateway) {
    throw new ApiError(400, `Order does not use ${gateway}`)
  }
    if (gateway === 'sslcommerz') {
      const email = order.customerSnapshot?.email
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new ApiError(422, 'A valid customer email is required for SSLCommerz')
      }
    }
  if (
    order.stockReservationStatus !== 'reserved' ||
    !order.reservationExpiresAt ||
    order.reservationExpiresAt <= now
  ) {
    throw new ApiError(422, 'Order stock reservation is expired')
  }
  if (!['pending', 'confirmed', 'processing'].includes(order.orderStatus)) {
    throw new ApiError(422, 'Order is not payable')
  }
}

function findOrderForAuthorization(OrderModel, orderId, session) {
  let query = OrderModel.findById(orderId)
  if (query.select) query = query.select('+guestAccessTokenHash')
  if (session && query.session) query = query.session(session)
  return query
}

export function createPaymentService(dependencies = {}) {
  const PaymentModel = dependencies.PaymentModel || Payment
  const OrderModel = dependencies.OrderModel || Order
  const mongooseInstance = dependencies.mongoose || mongoose
  const provider =
    dependencies.provider ||
    createSslCommerzProvider({ env })
  const now = dependencies.now || (() => new Date())
  const applyRedemptionFn =
    dependencies.applyRedemption || applyRedemption
  const notifyOrderStatus = dependencies.notifyOrderStatus ||
    createOrderStatusNotificationService({
      OrderModel,
      sendOrderStatusEmail: dependencies.sendOrderStatusEmail,
      logger: dependencies.logger,
      now,
    }).notify

  async function createAttempt({
    order,
    gateway,
    idempotencyKey,
    retryOf = null,
  }) {
    const existing = await PaymentModel.findOne({ idempotencyKey })
    if (existing) {
      if (
        existing.order.toString() !== order.id ||
        existing.gateway !== gateway
      ) {
        throw new ApiError(409, 'Idempotency key belongs to another payment')
      }
      return existing
    }

    const attemptNumber =
      (await PaymentModel.countDocuments({ order: order.id })) + 1
    const transactionId =
      gateway === 'cod'
        ? `COD-${order.id}`
        : generateTransactionId()

    try {
      return await PaymentModel.create({
        order: order.id,
        gateway,
        transactionId,
        idempotencyKey,
        attemptNumber,
        retryOf,
        amount: order.pricing.grandTotal,
        currency: order.pricing.currency || 'BDT',
        status: 'pending',
        verificationStatus: 'unverified',
        reconciliationStatus: 'none',
      })
    } catch (error) {
      if (error?.code === 11000) {
        const duplicate = await PaymentModel.findOne({ idempotencyKey })
        if (duplicate) return duplicate
      }
      throw error
    }
  }

  async function initiateProvider(attempt, order, customer) {
    if (attempt.gateway === 'cod') {
      return { redirectUrl: null, metadata: null }
    }
    try {
      const result = await provider.initiate({
        order,
        attempt,
        customer,
      })
      await PaymentModel.updateOne(
        { _id: attempt.id },
        {
          $set: {
            gatewaySessionKey: result.sessionKey,
            gatewayResponse: result.metadata,
          },
        },
      )
      return result
    } catch (error) {
      console.error('SSLCommerz initiation failed', error)
      await PaymentModel.updateOne(
        { _id: attempt.id },
        {
          $set: {
            status: 'failed',
            verificationStatus: 'failed',
            failureReason: 'Provider initiation failed',
          },
        },
      )
      throw new ApiError(502, 'Payment provider unavailable')
    }
  }

  async function initiate({
    orderId,
    gateway,
    idempotencyKey,
    guestAccessToken,
    user,
  }) {
    if (!idempotencyKey) {
      throw new ApiError(400, 'Idempotency-Key header is required')
    }
    if (!['sslcommerz', 'cod'].includes(gateway)) {
      throw new ApiError(400, 'Unsupported payment gateway')
    }

    const order = await findOrderForAuthorization(OrderModel, orderId)
    if (!order) throw new ApiError(404, 'Order not found')
    assertAuthorized(order, user, guestAccessToken)
    assertPayable(order, gateway, now())

    const attempt = await createAttempt({
      order,
      gateway,
      idempotencyKey,
    })
    if (
      attempt.gateway === 'sslcommerz' &&
      attempt.gatewayResponse?.redirectUrl
    ) {
      return safeAttempt(attempt, attempt.gatewayResponse.redirectUrl)
    }
    if (attempt.status !== 'pending') {
      return safeAttempt(attempt)
    }
    const result = await initiateProvider(attempt, order, {
      name: order.customerSnapshot?.name || order.shippingAddress.recipientName,
      email: order.customerSnapshot?.email || '',
      phone: order.customerSnapshot?.phone ||
        order.shippingAddress.phone,
    })
    return safeAttempt(attempt, result.redirectUrl)
  }

  async function retry({
    paymentId,
    idempotencyKey,
    guestAccessToken,
    user,
  }) {
    if (!idempotencyKey) {
      throw new ApiError(400, 'Idempotency-Key header is required')
    }
    const previous = await PaymentModel.findById(paymentId)
    if (!previous) throw new ApiError(404, 'Payment attempt not found')
    const order = await findOrderForAuthorization(OrderModel, previous.order)
    if (!order) throw new ApiError(404, 'Order not found')

    assertAuthorized(order, user, guestAccessToken)
    assertPayable(order, previous.gateway, now())
    if (previous.status === 'paid') {
      throw new ApiError(409, 'Payment attempt is already paid')
    }
    if (!['failed', 'cancelled'].includes(previous.status)) {
      throw new ApiError(409, 'Only failed or cancelled payments can be retried')
    }

    const attempt = await createAttempt({
      order,
      gateway: previous.gateway,
      idempotencyKey,
      retryOf: previous.id,
    })
    const result = await initiateProvider(attempt, order, {
      name: order.customerSnapshot?.name || order.shippingAddress.recipientName,
      email: order.customerSnapshot?.email || '',
      phone: order.customerSnapshot?.phone ||
        order.shippingAddress.phone,
    })
    return safeAttempt(attempt, result.redirectUrl)
  }

  async function markPaid(attempt, metadata) {
    const session = await mongooseInstance.startSession()
    try {
      let result
      await session.withTransaction(async () => {
        const current = await PaymentModel.findById(attempt.id).session(session)
        if (!current) throw new ApiError(404, 'Payment attempt not found')
        if (current.status === 'paid') {
          result = current
          return
        }
        const order = await OrderModel.findById(current.order).session(session)
        if (!order) throw new ApiError(404, 'Order not found')
        const settlementEligible =
          order.paymentStatus === 'pending' &&
          order.stockReservationStatus === 'reserved' &&
          order.reservationExpiresAt > now() &&
          ['pending', 'confirmed', 'processing'].includes(order.orderStatus)

        const updatedPayment = await PaymentModel.findOneAndUpdate(
          { _id: attempt.id, status: { $ne: 'paid' } },
          {
            $set: {
              status: 'paid',
              verificationStatus: 'verified',
              gatewayResponse: metadata,
              paidAt: now(),
              failureReason: null,
            },
          },
          { new: true, session },
        )

        const orderUpdate = await OrderModel.findOneAndUpdate(
          {
            _id: current.order,
            paymentStatus: 'pending',
            stockReservationStatus: 'reserved',
            reservationExpiresAt: { $gt: now() },
            orderStatus: { $in: ['pending', 'confirmed', 'processing'] },
          },
          {
            $set: { paymentStatus: 'paid' },
          },
          { new: true, session },
        )

        if (!orderUpdate) {
          if (
            order.orderStatus === 'cancelled' &&
            order.paymentStatus === 'pending'
          ) {
            await OrderModel.updateOne(
              {
                _id: current.order,
                orderStatus: 'cancelled',
                paymentStatus: 'pending',
              },
              { $set: { paymentStatus: 'paid' } },
              { session },
            )
          }
          await PaymentModel.updateOne(
            { _id: current.id },
            {
              $set: {
                reconciliationStatus: 'manual_review',
                reconciliationNote: settlementEligible
                  ? 'Another payment attempt already settled this order'
                  : order.orderStatus === 'cancelled'
                    ? 'Verified SSLCommerz charge arrived after cancellation; refund requires review'
                    : 'Verified charge arrived after order became unpayable or reservation expired',
              },
            },
            { session },
          )
        }

        if (orderUpdate) {
          await applyRedemptionFn(order.id, session)
        }

        result = updatedPayment || current
      })
      return result
    } finally {
      await session.endSession()
    }
  }

  async function processCallback({ callbackType, payload }) {
    const attempt = await PaymentModel.findOne({
      transactionId: payload.tran_id,
    })
    if (!attempt) throw new ApiError(404, 'Payment attempt not found')
    const order = await findOrderForAuthorization(OrderModel, attempt.order)
    if (!order) throw new ApiError(404, 'Order not found')

    if (
      String(payload.tran_id) !== attempt.transactionId ||
      Number(payload.amount) !== Number(attempt.amount) ||
      String(payload.currency).toUpperCase() !== attempt.currency
    ) {
      await PaymentModel.updateOne(
        { _id: attempt.id },
        {
          $set: {
            verificationStatus: 'mismatch',
            failureReason: 'Callback amount, currency or transaction mismatch',
          },
        },
      )
      throw new ApiError(400, 'Callback validation mismatch')
    }

    if (callbackType === 'success') {
      let verification
      try {
        verification = await provider.verifyCallback({
          payload,
          expected: {
            transactionId: attempt.transactionId,
            amount: attempt.amount,
            currency: attempt.currency,
          },
        })
      } catch {
        await PaymentModel.updateOne(
          { _id: attempt.id },
          {
            $set: {
              verificationStatus: 'failed',
              failureReason: 'Provider validation unavailable',
            },
          },
        )
        throw new ApiError(502, 'Payment provider unavailable')
      }
      if (!verification.verified) {
        await PaymentModel.updateOne(
          { _id: attempt.id },
          {
            $set: {
              verificationStatus: verification.verificationStatus,
              failureReason: verification.reason,
            },
          },
        )
        throw new ApiError(400, verification.reason)
      }
      const updated = await markPaid(attempt, verification.metadata)
      return safeAttempt(updated)
    }

    const status = callbackType === 'cancel' ? 'cancelled' : 'failed'
    const updated = await PaymentModel.findOneAndUpdate(
      {
        _id: attempt.id,
        status: { $ne: 'paid' },
      },
      {
        $set: {
          status,
          verificationStatus: 'failed',
          failureReason: callbackType === 'cancel'
            ? 'Payment cancelled'
            : 'Payment failed',
          gatewayResponse: {
            status: payload.status,
            tran_id: payload.tran_id,
            amount: payload.amount,
            currency: payload.currency,
          },
        },
      },
      { new: true },
    )
    return safeAttempt(updated || attempt)
  }

  async function getStatus({ paymentId, user, guestAccessToken }) {
    const attempt = await PaymentModel.findById(paymentId)
    if (!attempt) throw new ApiError(404, 'Payment attempt not found')
    const order = await OrderModel.findById(attempt.order)
    if (!order) throw new ApiError(404, 'Order not found')
    assertAuthorized(order, user, guestAccessToken)
    return safeAttempt(attempt)
  }

  async function confirmCod({ orderId, actorId, note }) {
    const order = await OrderModel.findById(orderId)
    if (!order) throw new ApiError(404, 'Order not found')
    if (order.paymentMethod !== 'cod') {
      throw new ApiError(400, 'Order is not COD')
    }
    if (order.paymentStatus === 'paid') {
      throw new ApiError(409, 'COD has already been collected')
    }
    if (!['out_for_delivery', 'delivered'].includes(order.orderStatus)) {
      throw new ApiError(422, 'COD can only be collected when the order is delivered')
    }
    if (
      order.orderStatus === 'out_for_delivery' &&
      order.stockReservationStatus !== 'committed'
    ) {
      throw new ApiError(422, 'Order has not been handed over for delivery')
    }

    const session = await mongooseInstance.startSession()
    try {
      let attempt
      let historyEntry = null
      await session.withTransaction(async () => {
        const currentOrder = await OrderModel.findById(order.id).session(session)
        if (!currentOrder) throw new ApiError(404, 'Order not found')
        if (
          !['out_for_delivery', 'delivered'].includes(currentOrder.orderStatus) ||
          currentOrder.paymentStatus !== 'pending'
        ) {
          throw new ApiError(409, 'COD collection has already been recorded')
        }

        attempt = await PaymentModel.findOne({
          order: order.id,
          gateway: 'cod',
        }).session(session)
        if (!attempt) {
          const [created] = await PaymentModel.create(
            [
              {
                order: order.id,
                gateway: 'cod',
                transactionId: `COD-${order.id}`,
                idempotencyKey: `cod-${order.id}`,
                attemptNumber: 1,
                amount: order.pricing.grandTotal,
                currency: order.pricing.currency || 'BDT',
                status: 'pending',
                verificationStatus: 'unverified',
              },
            ],
            { session },
          )
          attempt = created
        }

        const collectedAt = now()
        const completingDelivery = currentOrder.orderStatus === 'out_for_delivery'
        if (completingDelivery) {
          historyEntry = createOrderStatusHistoryEntry({
            previousStatus: 'out_for_delivery',
            status: 'delivered',
            actor: actorId,
            note: note || 'COD payment collected on delivery',
            at: collectedAt,
          })
        }
        const paymentUpdate = await PaymentModel.updateOne(
          { _id: attempt.id, status: { $ne: 'paid' } },
          {
            $set: {
              status: 'paid',
              verificationStatus: 'verified',
              paidAt: collectedAt,
              gatewayResponse: {
                collectionMethod: 'cash',
                collectedBy: actorId,
                collectedAt,
                note,
              },
            },
          },
          { session },
        )
        const orderUpdate = await OrderModel.updateOne(
          {
            _id: order.id,
            paymentStatus: 'pending',
            orderStatus: currentOrder.orderStatus,
          },
          {
            $set: {
              paymentStatus: 'paid',
              cashCollection: {
                collectedBy: actorId,
                collectedAt,
                note,
              },
              ...(completingDelivery
                ? { orderStatus: 'delivered', deliveredAt: collectedAt }
                : {}),
            },
            ...(historyEntry ? { $push: { statusHistory: historyEntry } } : {}),
          },
          { session },
        )
        if (paymentUpdate.modifiedCount !== 1 || orderUpdate.modifiedCount !== 1) {
          throw new ApiError(409, 'COD collection has already been recorded')
        }
        await applyRedemptionFn(order.id, session)
      })
      if (historyEntry) {
        const updatedOrder = await OrderModel.findById(order.id)
        await notifyOrderStatus(updatedOrder, historyEntry)
      }
      return safeAttempt(attempt)
    } finally {
      await session.endSession()
    }
  }

  async function reconcile({ paymentId, actorId, note }) {
    const attempt = await PaymentModel.findById(paymentId)
    if (!attempt) throw new ApiError(404, 'Payment attempt not found')
    await PaymentModel.updateOne(
      { _id: attempt.id },
      {
        $set: {
          reconciliationStatus: 'resolved',
          reconciliationNote: note,
          reconciledBy: actorId,
          reconciledAt: now(),
        },
      },
    )
    return safeAttempt(attempt)
  }

  return {
    initiate,
    retry,
    processCallback,
    getStatus,
    confirmCod,
    reconcile,
  }
}

const paymentService = createPaymentService()

export const initiatePayment = paymentService.initiate
export const retryPayment = paymentService.retry
export const processPaymentCallback = paymentService.processCallback
export const getPaymentStatus = paymentService.getStatus
export const confirmCodCollection = paymentService.confirmCod
export const reconcilePayment = paymentService.reconcile
