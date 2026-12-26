import crypto from 'crypto'
import mongoose from 'mongoose'
import Cart from '../models/Cart.js'
import InventoryMovement from '../models/InventoryMovement.js'
import Order from '../models/Order.js'
import Payment from '../models/Payment.js'
import Product from '../models/Product.js'
import User from '../models/User.js'
import { ApiError } from '../utils/ApiError.js'
import { inclusiveDateEnd } from '../utils/dateRange.js'
import { normalizeBangladeshPhone } from '../utils/phone.js'
import { hashToken } from '../utils/tokenHash.js'
import {
  ORDER_TRANSITIONS,
  createOrderStatusHistoryEntry,
} from '../utils/orderStatus.js'
import { env } from '../config/env.js'
import { quoteDelivery } from './deliveryService.js'
import { emailService } from './emailService.js'
import { createOrderStatusNotificationService } from './orderStatusNotificationService.js'
import { createOrderReceiptPdf } from './orderReceiptPdfService.js'
import {
  releaseRedemption,
  redeemCoupon,
  validateCoupon,
} from './couponService.js'

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function isoDate(value) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function aggregationId(value) {
  return mongoose.Types.ObjectId.isValid(value)
    ? new mongoose.Types.ObjectId(value)
    : value
}

function generateOrderNumber() {
  return `BD-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`
}

function normalizeAddress(address) {
  return {
    recipientName: address.recipientName || address.recipient,
    phone: normalizeBangladeshPhone(address.phone),
    email: address.email ? String(address.email).trim().toLowerCase() : '',
    division: String(address.division).trim(),
    district: String(address.district).trim(),
    upazila: String(address.upazila).trim(),
    area: String(address.area).trim(),
    postalCode: address.postalCode || '',
    fullAddress: String(address.fullAddress).trim(),
    deliveryInstructions: address.deliveryInstructions || '',
  }
}

function validateAddress(address, requireEmail = false) {
  const required = [
    'recipientName',
    'phone',
    'division',
    'district',
    'upazila',
    'area',
    'fullAddress',
  ]
  for (const field of required) {
    if (!address?.[field]) {
      throw new ApiError(422, `${field} is required`)
    }
  }
  const normalized = normalizeAddress(address)
  if (requireEmail && !normalized.email) {
    throw new ApiError(422, 'Email is required for guest order confirmation')
  }
  if (
    normalized.email &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized.email)
  ) {
    throw new ApiError(422, 'A valid email is required')
  }
  return normalized
}

function validateItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ApiError(422, 'At least one order item is required')
  }
  const keys = new Set()
  for (const item of items) {
    if (!item.productId || !item.variantId || !Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new ApiError(422, 'Invalid order item')
    }
    const key = `${item.productId}:${item.variantId}`
    if (keys.has(key)) {
      throw new ApiError(422, 'Duplicate product/variant in order')
    }
    keys.add(key)
  }
}

function buildTrackingDetails(order) {
  const createdAt = isoDate(order.createdAt)
  const createdAtDate = createdAt ? new Date(createdAt) : null
  const estimatedDaysMin = Number(order.deliverySnapshot?.estimatedDaysMin)
  const estimatedDaysMax = Number(order.deliverySnapshot?.estimatedDaysMax)
  const estimatedDelivery =
    createdAtDate &&
    order.deliverySnapshot?.estimatedDaysMin != null &&
    order.deliverySnapshot?.estimatedDaysMax != null &&
    Number.isFinite(estimatedDaysMin) &&
    Number.isFinite(estimatedDaysMax)
      ? {
          from: new Date(
            createdAtDate.getTime() + estimatedDaysMin * 24 * 60 * 60 * 1000,
          ).toISOString(),
          to: new Date(
            createdAtDate.getTime() + estimatedDaysMax * 24 * 60 * 60 * 1000,
          ).toISOString(),
        }
      : null

  return {
    orderNumber: order.orderNumber,
    customer: {
      name:
        order.customerSnapshot?.name ||
        order.shippingAddress?.recipientName ||
        'Customer',
    },
    items: (order.items || []).map((item) => ({
      productName: item.productName,
      imageUrl: item.image?.url || '',
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    })),
    pricing: {
      grandTotal: order.pricing?.grandTotal,
      currency: order.pricing?.currency || 'BDT',
    },
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    createdAt,
    estimatedDelivery:
      ['cancelled', 'returned'].includes(order.orderStatus)
        ? null
        : estimatedDelivery,
    statusHistory: (order.statusHistory || []).map((entry) => ({
      status: entry.status,
      at: isoDate(entry.at),
    })),
  }
}

async function calculateCoupon(code, subtotal, userId, guestPhone, session) {
  if (!code) return { discount: 0, snapshot: null }
  const coupon = await validateCoupon({
    code,
    subtotal,
    userId,
    guestPhone,
    session,
  })
  return {
    discount: coupon.discount,
    snapshot: {
      code: coupon.code,
      type: coupon.discountType,
      value: coupon.discountValue,
      maximumDiscount: coupon.maximumDiscount,
      discount: coupon.discount,
    },
    couponId: coupon.couponId,
  }
}

async function calculatePricing(
  items,
  address,
  couponCode,
  userId,
  guestPhone,
  ProductModel = Product,
  session,
  getDeliveryQuote = quoteDelivery,
) {
  let subtotal = 0
  const snapshots = []

  for (const requested of items) {
    const product = await ProductModel.findById(requested.productId)
    if (
      !product ||
      product.deletedAt ||
      product.status !== 'active'
    ) {
      throw new ApiError(404, 'Product is unavailable')
    }
    const variant = product.variants.id(requested.variantId)
    if (!variant || !variant.isActive) {
      throw new ApiError(404, 'Product variant is unavailable')
    }
    const available = variant.stockOnHand - variant.reservedQty
    if (requested.quantity > available) {
      throw new ApiError(422, 'Insufficient stock')
    }

    const lineTotal = variant.price * requested.quantity
    subtotal += lineTotal
    snapshots.push({
      product: product.id,
      productName: product.name,
      productSlug: product.slug,
      variantId: variant.id,
      sku: variant.sku,
      attributes: variant.attributes,
      image: product.images?.find((image) => image.isPrimary) ||
        product.images?.[0] ||
        {},
      unitPrice: variant.price,
      quantity: requested.quantity,
      lineTotal,
      stockOnHandBefore: variant.stockOnHand,
      reservedQtyBefore: variant.reservedQty,
    })
  }

  const delivery = await getDeliveryQuote()
  const coupon = await calculateCoupon(
    couponCode,
    subtotal,
    userId,
    guestPhone,
    session,
  )
  const taxRate = Number(env.taxRatePercent || 0)
  const tax = taxRate > 0
    ? Math.round(((subtotal - coupon.discount) * taxRate) / 100)
    : 0
  const grandTotal =
    subtotal + delivery.deliveryFee + tax - coupon.discount

  return {
    snapshots,
    pricing: {
      subtotal,
      deliveryFee: delivery.deliveryFee,
      discount: coupon.discount,
      tax,
      grandTotal,
      currency: 'BDT',
    },
    couponSnapshot: coupon.snapshot,
    couponId: coupon.couponId,
    delivery,
  }
}

export function createOrderService(dependencies = {}) {
  const OrderModel = dependencies.OrderModel || Order
  const ProductModel = dependencies.ProductModel || Product
  const UserModel = dependencies.UserModel || User
  const CartModel = dependencies.CartModel || Cart
  const InventoryMovementModel =
    dependencies.InventoryMovementModel || InventoryMovement
  const PaymentModel = dependencies.PaymentModel || Payment
  const mongooseInstance = dependencies.mongoose || mongoose
  const pricingCalculator = dependencies.pricingCalculator ||
    ((items, address, couponCode, userId, guestPhone, session) =>
      calculatePricing(
        items,
        address,
        couponCode,
        userId,
        guestPhone,
        ProductModel,
        session,
        dependencies.quoteDelivery || quoteDelivery,
      ))
  const releaseCouponRedemption = dependencies.releaseRedemption || releaseRedemption
  const buildReceiptPdf = dependencies.createOrderReceiptPdf || createOrderReceiptPdf
  const sendOrderReceiptEmail =
    dependencies.sendOrderReceiptEmail || emailService.sendOrderReceiptEmail
  const sendOrderCompletionReceiptEmail =
    dependencies.sendOrderCompletionReceiptEmail ||
    emailService.sendOrderCompletionReceiptEmail
  const logger = dependencies.logger || console
  const now = dependencies.now || (() => new Date())
  const reservationMinutes = dependencies.reservationMinutes || 30
  const notifyOrderStatus = dependencies.notifyOrderStatus ||
    createOrderStatusNotificationService({
      OrderModel,
      sendOrderStatusEmail: dependencies.sendOrderStatusEmail,
      logger,
      now,
    }).notify

  async function deliverOrderReceipt(order) {
    const orderId = order.id || order._id
    try {
      const receiptPdf = await buildReceiptPdf(order)
      await sendOrderReceiptEmail({
        to: order.customerSnapshot.email,
        order,
        receiptPdf,
      })
      const sentAt = now()
      await OrderModel.updateOne(
        { _id: orderId },
        { $set: { receiptEmailStatus: 'sent', receiptEmailSentAt: sentAt } },
      )
      order.receiptEmailStatus = 'sent'
      order.receiptEmailSentAt = sentAt
    } catch {
      order.receiptEmailStatus = 'failed'
      try {
        await OrderModel.updateOne(
          { _id: orderId },
          { $set: { receiptEmailStatus: 'failed' } },
        )
      } catch {
        logger.error('Could not persist order receipt email status')
      }
      logger.error('Order receipt email delivery failed', {
        orderNumber: order.orderNumber,
      })
    }
  }

  async function deliverOrderCompletionReceipt(order) {
    const orderId = order.id || order._id
    let status = 'sent'
    let emailError = ''
    let sentAt

    try {
      const to = order.customerSnapshot?.email || order.shippingAddress?.email
      if (!to) throw new Error('Customer email is unavailable')
      const receiptPdf = await buildReceiptPdf(order)
      await sendOrderCompletionReceiptEmail({ to, order, receiptPdf })
      sentAt = now()
    } catch (error) {
      status = 'failed'
      emailError = String(error?.message || 'Email delivery failed').slice(0, 500)
      logger.error('Completed order receipt email delivery failed', {
        orderNumber: order.orderNumber,
        error: emailError,
      })
    }

    const fields = {
      completionReceiptEmailStatus: status,
      completionReceiptEmailError: emailError,
    }
    if (sentAt) fields.completionReceiptEmailSentAt = sentAt

    try {
      const result = await OrderModel.updateOne(
        {
          _id: orderId,
          orderStatus: 'completed',
          completionReceiptEmailStatus: 'pending',
        },
        { $set: fields },
      )
      if (result.modifiedCount !== 1) {
        logger.error('Could not persist completed order receipt email status', {
          orderNumber: order.orderNumber,
        })
      }
    } catch (error) {
      logger.error('Could not persist completed order receipt email status', {
        orderNumber: order.orderNumber,
        error: error?.message || 'Database update failed',
      })
    }
  }

  async function findIdempotentOrder(idempotencyKey) {
    const query = OrderModel.findOne({ idempotencyKey })
    return query.select
      ? query.select('+guestAccessTokenHash')
      : query
  }

  function replayOrder(existing, userId, payload) {
    const existingUser = existing.user?.toString() || null
    const requestUser = userId?.toString() || null
    if (existingUser !== requestUser) {
      throw new ApiError(409, 'Idempotency key belongs to another checkout')
    }
    if (!userId) {
      const token = payload.guestAccessToken
      if (!token || !payload.address?.phone) {
        throw new ApiError(409, 'Guest checkout retry credentials do not match')
      }
      const phone = normalizeBangladeshPhone(payload.address.phone)
      if (
        existing.guestAccessTokenHash !== hashToken(token) ||
        existing.shippingAddress.phone !== phone
      ) {
        throw new ApiError(409, 'Guest checkout retry credentials do not match')
      }
      const replay = existing.toObject()
      delete replay.guestAccessTokenHash
      return { ...replay, guestAccessToken: token }
    }
    return existing
  }

  async function quote(payload, userId) {
    validateItems(payload.items)
    const address = validateAddress(payload.address, !userId)
    const result = await pricingCalculator(
      payload.items,
      address,
      payload.couponCode,
      userId,
      address.phone,
    )
    return {
      items: result.snapshots,
      pricing: result.pricing,
      delivery: result.delivery,
      coupon: result.couponSnapshot,
      currency: 'BDT',
    }
  }

  async function reserveVariant(productId, variantId, quantity, session) {
    const pipelineVariantId = aggregationId(variantId)
    const updated = await ProductModel.updateOne(
      {
        _id: productId,
        status: 'active',
        deletedAt: null,
        variants: { $elemMatch: { _id: variantId, isActive: true } },
      },
      [
        {
          $set: {
            variants: {
              $map: {
                input: '$variants',
                as: 'variant',
                in: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ['$$variant._id', pipelineVariantId] },
                        {
                          $gte: [
                            {
                              $subtract: [
                                '$$variant.stockOnHand',
                                '$$variant.reservedQty',
                              ],
                            },
                            quantity,
                          ],
                        },
                      ],
                    },
                    {
                      $mergeObjects: [
                        '$$variant',
                        {
                          reservedQty: {
                            $add: ['$$variant.reservedQty', quantity],
                          },
                        },
                      ],
                    },
                    '$$variant',
                  ],
                },
              },
            },
          },
        },
      ],
      { session, updatePipeline: true },
    )
    if (updated.modifiedCount !== 1) {
      throw new ApiError(422, 'Insufficient stock')
    }

    const currentVariant = await readVariantStock(productId, variantId, session)
    return currentVariant
      ? {
          stockOnHandBefore: currentVariant.stockOnHand,
          stockOnHandAfter: currentVariant.stockOnHand,
          reservedQtyBefore: currentVariant.reservedQty - quantity,
          reservedQtyAfter: currentVariant.reservedQty,
        }
      : null
  }

  async function readVariantStock(productId, variantId, session) {
    if (!ProductModel.findById) return null
    let query = ProductModel.findById(productId)
    if (query.session) query = query.session(session)
    if (query.select) query = query.select('variants')
    if (query.lean) query = query.lean()
    const product = await query
    const variant = product?.variants?.find(
      (entry) => entry._id?.toString() === variantId?.toString(),
    )
    return variant || null
  }

  async function createOrder({ userId, idempotencyKey, payload }) {
    if (!idempotencyKey) {
      throw new ApiError(400, 'Idempotency-Key header is required')
    }
    if (userId) {
      const customer = await UserModel.findById(userId)
        .select('emailVerified role status deletedAt')
      if (
        !customer ||
        customer.deletedAt ||
        customer.status === 'blocked' ||
        customer.role !== 'customer'
      ) {
        throw new ApiError(403, 'Customer is unavailable for checkout')
      }
      if (customer.emailVerified !== true) {
        throw new ApiError(403, 'Please verify your email address before placing an order')
      }
    }
    const existing = await findIdempotentOrder(idempotencyKey)
    if (existing) {
      const replay = replayOrder(existing, userId, payload)
      if (userId) {
        await CartModel.updateOne({ user: userId }, { $set: { items: [] } })
      }
      return replay
    }

    validateItems(payload.items)
    const address = validateAddress(payload.address, !userId)
    const session = await mongooseInstance.startSession()
    let createdOrder
    let accessToken
    try {
      await session.withTransaction(async () => {
        const pricing = await pricingCalculator(
          payload.items,
          address,
          payload.couponCode,
          userId,
          address.phone,
          session,
        )
        if (
          !pricing.delivery.enabledPaymentMethods.includes(
            payload.paymentMethod,
          )
        ) {
          throw new ApiError(
            422,
            'The selected payment method is not enabled',
          )
        }
        accessToken = payload.guestAccessToken || crypto.randomBytes(32).toString('hex')
        if (!userId && !/^[a-f0-9]{64}$/i.test(accessToken)) {
          throw new ApiError(422, 'Guest order access token must be 32 random bytes in hex')
        }

        let customerSnapshot
        if (userId) {
          customerSnapshot = await UserModel.findById(userId)
            .select('name email phone role status deletedAt')
            .session(session)
          if (
            !customerSnapshot ||
            customerSnapshot.deletedAt ||
            customerSnapshot.status === 'blocked' ||
            customerSnapshot.role === 'admin'
          ) {
            throw new ApiError(403, 'Customer is unavailable for checkout')
          }
          customerSnapshot = {
            name: customerSnapshot.name,
            email: customerSnapshot.email,
            phone: customerSnapshot.phone,
          }
        } else {
          customerSnapshot = {
            name: address.recipientName,
            email: address.email,
            phone: address.phone,
          }
        }
        if (
          !customerSnapshot.email ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerSnapshot.email)
        ) {
          throw new ApiError(422, 'A valid email is required for order confirmation')
        }

        const reservationMovements = new Map()
        for (const item of pricing.snapshots) {
          const stock = await reserveVariant(
            item.product,
            item.variantId,
            item.quantity,
            session,
          )
          reservationMovements.set(item, stock)
        }

        const [order] = await OrderModel.create(
          [
            {
              orderNumber: generateOrderNumber(),
              idempotencyKey,
              user: userId || null,
              customerSnapshot,
              guestAccessTokenHash: userId
                ? null
                : hashToken(accessToken),
              receiptEmailStatus: 'pending',
              items: pricing.snapshots,
              shippingAddress: address,
              pricing: pricing.pricing,
              couponSnapshot: pricing.couponSnapshot,
              paymentMethod: payload.paymentMethod,
              paymentStatus: 'pending',
              orderStatus: 'pending',
              statusHistory: [
                createOrderStatusHistoryEntry({
                  status: 'pending',
                  actor: userId ? 'customer' : 'guest',
                  actorId: userId,
                  note: 'Order created',
                  at: now(),
                  notificationStatus: 'not_required',
                }),
              ],
              stockReservationStatus: 'reserved',
              reservationExpiresAt: new Date(
                now().getTime() + reservationMinutes * 60 * 1000,
              ),
              deliverySnapshot: {
                charge: pricing.delivery.deliveryFee,
                estimatedDaysMin: pricing.delivery.estimatedDaysMin,
                estimatedDaysMax: pricing.delivery.estimatedDaysMax,
              },
            },
          ],
          { session },
        )

        for (const item of pricing.snapshots) {
          const stock = reservationMovements.get(item)
          await InventoryMovementModel.create(
            [
              {
                product: item.product,
                variantId: item.variantId,
                order: order.id,
                type: 'reserve',
                quantity: item.quantity,
                stockOnHandBefore: stock?.stockOnHandBefore ?? item.stockOnHandBefore,
                stockOnHandAfter: stock?.stockOnHandAfter ?? item.stockOnHandBefore,
                reservedQtyBefore: stock?.reservedQtyBefore ?? item.reservedQtyBefore,
                reservedQtyAfter: stock?.reservedQtyAfter ?? item.reservedQtyBefore + item.quantity,
                actor: userId ? 'customer' : 'guest',
                note: 'Order reservation',
              },
            ],
            { session },
          )
        }

        if (pricing.couponId) {
          await redeemCoupon({
            couponId: pricing.couponId,
            orderId: order.id,
            userId,
            guestPhone: address.phone,
            discountAmount: pricing.pricing.discount,
            subtotal: pricing.pricing.subtotal,
            discountType: pricing.couponSnapshot.type,
            discountValue: pricing.couponSnapshot.value,
            maximumDiscount: pricing.couponSnapshot.maximumDiscount,
            session,
          })
        }
        createdOrder = order
      })

    } catch (error) {
      if (error?.code === 11000) {
        const racedOrder = await findIdempotentOrder(idempotencyKey)
        if (racedOrder) return replayOrder(racedOrder, userId, payload)
      }
      throw error
    } finally {
      await session.endSession()
    }

    await deliverOrderReceipt(createdOrder)
    if (userId) {
      await CartModel.updateOne(
        { user: userId },
        { $set: { items: [] } },
      )
    }
    if (!userId) {
      const response = createdOrder.toObject()
      delete response.guestAccessTokenHash
      return {
        ...response,
        guestAccessToken: accessToken,
      }
    }
    return createdOrder
  }

  async function listUserOrders(userId) {
    return OrderModel.find({ user: userId })
      .sort({ createdAt: -1 })
      .lean()
  }

  async function getOrder(userId, orderId) {
    const order = await OrderModel.findById(orderId)
    if (!order) throw new ApiError(404, 'Order not found')
    if (userId && order.user?.toString() !== userId) {
      throw new ApiError(403, 'Order access denied')
    }
    return order
  }

  async function trackOrder({ orderNumber, email, phone }) {
    const normalizedOrderNumber = String(orderNumber || '').trim().toUpperCase()
    const normalizedEmail = String(email || '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new ApiError(422, 'Enter a valid email address')
    }
    const normalizedPhone = normalizeBangladeshPhone(phone)
    if (!normalizedOrderNumber || normalizedOrderNumber.length > 80) {
      throw new ApiError(422, 'Enter a valid order number')
    }

    const emailMatch = new RegExp(`^${escapeRegex(normalizedEmail)}$`, 'i')
    const order = await OrderModel.findOne({
      orderNumber: normalizedOrderNumber,
      $and: [
        {
          $or: [
            { 'customerSnapshot.email': emailMatch },
            { 'shippingAddress.email': emailMatch },
          ],
        },
        {
          $or: [
            { 'shippingAddress.phone': normalizedPhone },
            { 'customerSnapshot.phone': normalizedPhone },
          ],
        },
      ],
    }, {
      _id: 0,
      orderNumber: 1,
      'customerSnapshot.name': 1,
      'shippingAddress.recipientName': 1,
      'items.productName': 1,
      'items.image.url': 1,
      'items.quantity': 1,
      'items.lineTotal': 1,
      'pricing.grandTotal': 1,
      'pricing.currency': 1,
      paymentMethod: 1,
      paymentStatus: 1,
      orderStatus: 1,
      createdAt: 1,
      'deliverySnapshot.estimatedDaysMin': 1,
      'deliverySnapshot.estimatedDaysMax': 1,
      'statusHistory.status': 1,
      'statusHistory.at': 1,
    })
    if (!order) throw new ApiError(404, 'Unable to verify order details')
    return buildTrackingDetails(order)
  }

  async function rejectReturn(orderId, actor, note) {
    const order = await OrderModel.findById(orderId)
    if (!order) throw new ApiError(404, 'Order not found')
    if (order.returnRequest?.status === 'rejected') return order
    if (order.returnRequest?.status !== 'requested') {
      throw new ApiError(422, 'A pending return request is required')
    }

    const reviewedAt = now()
    const result = await OrderModel.updateOne(
      {
        _id: order.id,
        'returnRequest.status': 'requested',
      },
      {
        $set: {
          'returnRequest.status': 'rejected',
          'returnRequest.reviewedAt': reviewedAt,
          'returnRequest.reviewedBy': mongoose.Types.ObjectId.isValid(actor)
            ? actor
            : null,
          'returnRequest.reviewNote': String(note || '').trim(),
        },
      },
    )
    if (result.modifiedCount !== 1) {
      throw new ApiError(409, 'Return request changed concurrently')
    }
    return OrderModel.findById(order.id)
  }

  async function approveReturn(orderId, actor, note) {
    const order = await OrderModel.findById(orderId)
    if (!order) throw new ApiError(404, 'Order not found')
    if (order.orderStatus === 'returned') return order
    if (!ORDER_TRANSITIONS[order.orderStatus]?.includes('returned')) {
      throw new ApiError(422, 'Invalid order status transition')
    }
    if (order.paymentStatus !== 'paid') {
      throw new ApiError(422, 'Order must be paid before it can be returned')
    }
    if (order.returnRequest?.status === 'rejected') {
      throw new ApiError(409, 'A rejected return request cannot be approved')
    }

    const statusAt = now()
    const historyEntry = createOrderStatusHistoryEntry({
      previousStatus: order.orderStatus,
      status: 'returned',
      actor,
      note,
      at: statusAt,
    })
    const session = await mongooseInstance.startSession()
    try {
      await session.withTransaction(async () => {
        const paidPaymentQuery = PaymentModel.findOne({
          order: order.id,
          status: 'paid',
          recordType: { $ne: 'refund' },
        })
        const paidPayment = paidPaymentQuery?.session
          ? await paidPaymentQuery.session(session)
          : await paidPaymentQuery
        if (!paidPayment) {
          throw new ApiError(422, 'A paid payment record is required for refund')
        }
        if (
          paidPayment.gateway !== order.paymentMethod ||
          !paidPayment.transactionId
        ) {
          throw new ApiError(409, 'Payment method or transaction reference mismatch')
        }
        if (
          Number(paidPayment.amount) !== Number(order.pricing.grandTotal) ||
          String(paidPayment.currency || 'BDT') !==
            String(order.pricing.currency || 'BDT')
        ) {
          throw new ApiError(409, 'Payment amount or currency mismatch')
        }

        const existingQuery = PaymentModel.findOne({
          refundOf: paidPayment.id,
          recordType: 'refund',
        })
        const existingRefund = existingQuery?.session
          ? await existingQuery.session(session)
          : await existingQuery
        if (!existingRefund) {
          const countQuery = PaymentModel.countDocuments({
            order: order.id,
          })
          const attemptCount = countQuery?.session
            ? await countQuery.session(session)
            : await countQuery
          const refundIdempotencyKey =
            `refund-${order.id}-${paidPayment.id}`
          try {
            await PaymentModel.create(
              [{
                recordType: 'refund',
                order: order.id,
                customer: order.user || null,
                refundOf: paidPayment.id,
                gateway: paidPayment.gateway,
                transactionId: paidPayment.transactionId,
                idempotencyKey: refundIdempotencyKey,
                attemptNumber: attemptCount + 1,
                amount: order.pricing.grandTotal,
                currency: order.pricing.currency || 'BDT',
                status: 'pending',
                verificationStatus: 'unverified',
                reconciliationStatus: 'none',
                refundStatus: 'pending',
                refundRequestedAt: statusAt,
                refundReason: String(note || '').trim(),
              }],
              { session },
            )
          } catch (error) {
            if (error?.code !== 11000) throw error
            const duplicateQuery = PaymentModel.findOne({
              refundOf: paidPayment.id,
              recordType: 'refund',
            })
            const duplicate = duplicateQuery?.session
              ? await duplicateQuery.session(session)
              : await duplicateQuery
            if (!duplicate) throw error
          }
        }

        const returnRequest = {
          status: 'approved',
          reason: order.returnRequest?.reason || '',
          requestedAt: order.returnRequest?.requestedAt || statusAt,
          reviewedAt: statusAt,
          reviewedBy: mongoose.Types.ObjectId.isValid(actor) ? actor : null,
          reviewNote: String(note || '').trim(),
        }
        const orderUpdate = await OrderModel.updateOne(
          {
            _id: order.id,
            orderStatus: order.orderStatus,
            paymentStatus: 'paid',
            stockReservationStatus: 'committed',
          },
          {
            $set: {
              orderStatus: 'returned',
              returnedAt: statusAt,
              returnRequest,
            },
            $push: { statusHistory: historyEntry },
          },
          { session },
        )
        if (orderUpdate.modifiedCount !== 1) {
          throw new ApiError(409, 'Order status changed concurrently')
        }

        for (const item of order.items) {
          const variantId = aggregationId(item.variantId)
          const stockUpdate = await ProductModel.updateOne(
            {
              _id: item.product,
              variants: {
                $elemMatch: {
                  _id: variantId,
                  stockOnHand: { $gte: 0 },
                },
              },
            },
            [
              {
                $set: {
                  variants: {
                    $map: {
                      input: '$variants',
                      as: 'variant',
                      in: {
                        $cond: [
                          { $eq: ['$$variant._id', variantId] },
                          {
                            $mergeObjects: [
                              '$$variant',
                              {
                                stockOnHand: {
                                  $add: [
                                    '$$variant.stockOnHand',
                                    item.quantity,
                                  ],
                                },
                              },
                            ],
                          },
                          '$$variant',
                        ],
                      },
                    },
                  },
                },
              },
            ],
            { session, updatePipeline: true },
          )
          if (stockUpdate.modifiedCount !== 1) {
            throw new ApiError(409, 'Returned item stock is unavailable')
          }
          const currentVariant = await readVariantStock(
            item.product,
            item.variantId,
            session,
          )
          await InventoryMovementModel.create(
            [
              {
                product: item.product,
                variantId: item.variantId,
                order: order.id,
                type: 'restock',
                quantity: item.quantity,
                stockOnHandBefore:
                  (currentVariant?.stockOnHand ?? item.quantity) -
                  item.quantity,
                stockOnHandAfter: currentVariant?.stockOnHand ?? 0,
                reservedQtyBefore: currentVariant?.reservedQty ?? 0,
                reservedQtyAfter: currentVariant?.reservedQty ?? 0,
                actor,
                note: note || 'Returned item restocked',
              },
            ],
            { session },
          )
        }
      })
    } finally {
      await session.endSession()
    }
    const updatedOrder = await OrderModel.findById(order.id)
    await notifyOrderStatus(updatedOrder, historyEntry)
    return OrderModel.findById(order.id)
  }

  async function completeRefund(orderId) {
    const order = await OrderModel.findById(orderId)
    if (!order) throw new ApiError(404, 'Order not found')
    if (order.orderStatus !== 'returned') {
      throw new ApiError(422, 'Only approved returns can be refunded')
    }
    if (order.returnRequest?.status !== 'approved') {
      throw new ApiError(422, 'Return approval is required')
    }

    const session = await mongooseInstance.startSession()
    try {
      await session.withTransaction(async () => {
        const refundQuery = PaymentModel.findOne({
          order: order.id,
          recordType: 'refund',
        })
        const refund = refundQuery?.session
          ? await refundQuery.session(session)
          : await refundQuery
        if (!refund) {
          throw new ApiError(404, 'Refund record not found')
        }

        const completedAt = now()
        const refundUpdate = await PaymentModel.updateOne(
          {
            _id: refund.id,
            recordType: 'refund',
            refundStatus: { $ne: 'completed' },
          },
          {
            $set: {
              status: 'refunded',
              refundStatus: 'completed',
              refundedAt: completedAt,
            },
          },
          { session },
        )
        if (
          refundUpdate.modifiedCount !== 1 &&
          refund.refundStatus !== 'completed'
        ) {
          throw new ApiError(409, 'Refund status changed concurrently')
        }

        const orderUpdate = await OrderModel.updateOne(
          {
            _id: order.id,
            orderStatus: 'returned',
            paymentStatus: { $in: ['paid', 'refunded'] },
          },
          {
            $set: { paymentStatus: 'refunded' },
          },
          { session },
        )
        if (orderUpdate.modifiedCount !== 1 && order.paymentStatus !== 'refunded') {
          throw new ApiError(409, 'Order payment status changed concurrently')
        }
      })
    } finally {
      await session.endSession()
    }
    return OrderModel.findById(order.id)
  }

  async function transitionOrder(orderId, status, actor, note, action) {
    if (action === 'reject_return') {
      return rejectReturn(orderId, actor, note)
    }
    if (action === 'complete_refund') {
      return completeRefund(orderId)
    }
    const order = await OrderModel.findById(orderId)
    if (!order) throw new ApiError(404, 'Order not found')
    if (status === 'returned' && order.orderStatus === 'returned') {
      return order
    }
    if (!ORDER_TRANSITIONS[order.orderStatus]?.includes(status)) {
      throw new ApiError(422, 'Invalid order status transition')
    }

    if (status === 'delivered') {
      if (order.paymentMethod === 'cod') {
        throw new ApiError(
          422,
          'Confirm delivery and collect COD payment together',
        )
      }
      if (order.paymentStatus !== 'paid') {
        throw new ApiError(422, 'Prepaid order must be paid before delivery')
      }
    }
    if (status === 'completed' && order.paymentStatus !== 'paid') {
      throw new ApiError(422, 'Order must be paid before it can be completed')
    }

    if (status === 'cancelled') {
      return cancelOrder(orderId, null, actor, note)
    }
    if (status === 'returned') {
      return approveReturn(orderId, actor, note)
    }

    const statusAt = now()
    const historyEntry = createOrderStatusHistoryEntry({
      previousStatus: order.orderStatus,
      status,
      actor,
      note,
      at: statusAt,
    })

    if (status === 'shipped') {
      const session = await mongooseInstance.startSession()
      try {
        await session.withTransaction(async () => {
          const orderUpdate = await OrderModel.updateOne(
            {
              _id: order.id,
              orderStatus: order.orderStatus,
              stockReservationStatus: 'reserved',
            },
            {
              $set: {
                orderStatus: 'shipped',
                stockReservationStatus: 'committed',
              },
              $push: { statusHistory: historyEntry },
            },
            { session },
          )
          if (orderUpdate.modifiedCount !== 1) {
            throw new ApiError(409, 'Order status changed concurrently')
          }
          for (const item of order.items) {
            const variantId = aggregationId(item.variantId)
            const stockUpdate = await ProductModel.updateOne(
              {
                _id: item.product,
                variants: {
                  $elemMatch: {
                    _id: variantId,
                    reservedQty: { $gte: item.quantity },
                    stockOnHand: { $gte: item.quantity },
                  },
                },
              },
              [
                {
                  $set: {
                    variants: {
                      $map: {
                        input: '$variants',
                        as: 'variant',
                        in: {
                          $cond: [
                            { $eq: ['$$variant._id', variantId] },
                            {
                              $mergeObjects: [
                                '$$variant',
                                {
                                  stockOnHand: {
                                    $subtract: [
                                      '$$variant.stockOnHand',
                                      item.quantity,
                                    ],
                                  },
                                  reservedQty: {
                                    $subtract: [
                                      '$$variant.reservedQty',
                                      item.quantity,
                                    ],
                                  },
                                },
                              ],
                            },
                            '$$variant',
                          ],
                        },
                      },
                    },
                  },
                },
              ],
              { session, updatePipeline: true },
            )
            if (stockUpdate.modifiedCount !== 1) {
              throw new ApiError(409, 'Order stock reservation is unavailable')
            }
            const currentVariant = await readVariantStock(
              item.product,
              item.variantId,
              session,
            )
            await InventoryMovementModel.create(
              [
                {
                  product: item.product,
                  variantId: item.variantId,
                  order: order.id,
                  type: 'commit',
                  quantity: item.quantity,
                  stockOnHandBefore: (currentVariant?.stockOnHand ?? item.quantity) + item.quantity,
                  stockOnHandAfter: currentVariant?.stockOnHand ?? 0,
                  reservedQtyBefore: (currentVariant?.reservedQty ?? 0) + item.quantity,
                  reservedQtyAfter: currentVariant?.reservedQty ?? 0,
                  actor,
                  note: note || 'Committed on shipment',
                },
              ],
              { session },
            )
          }
        })
      } finally {
        await session.endSession()
      }
      const updatedOrder = await OrderModel.findById(order.id)
      await notifyOrderStatus(updatedOrder, historyEntry)
      return OrderModel.findById(order.id)
    }

    const fields = { orderStatus: status }
    if (status === 'delivered') fields.deliveredAt = now()
    if (status === 'completed') {
      fields.completedAt = statusAt
      fields.completionReceiptEmailStatus = 'pending'
      fields.completionReceiptEmailError = ''
    }
    if (status === 'returned') fields.returnedAt = now()
    const requiresCommittedStock = [
      'shipped',
      'out_for_delivery',
      'delivered',
      'completed',
      'returned',
    ].includes(order.orderStatus)
    const result = await OrderModel.updateOne(
      {
        _id: order.id,
        orderStatus: order.orderStatus,
        stockReservationStatus: requiresCommittedStock
          ? 'committed'
          : 'reserved',
      },
      {
        $set: fields,
        $push: { statusHistory: historyEntry },
      },
    )
    if (result.modifiedCount !== 1) {
      throw new ApiError(409, 'Order status changed concurrently')
    }
    const updatedOrder = await OrderModel.findById(order.id)
    await notifyOrderStatus(updatedOrder, historyEntry)
    if (status === 'completed') {
      await deliverOrderCompletionReceipt(updatedOrder)
    }
    return OrderModel.findById(order.id)
  }

  async function listAdminOrders({
    search,
    paymentStatus,
    orderStatus,
    from,
    to,
    page = 1,
    limit = 20,
  } = {}) {
    const filter = {}
    if (paymentStatus) filter.paymentStatus = paymentStatus
    if (orderStatus) filter.orderStatus = orderStatus
    if (from || to) {
      filter.createdAt = {}
      if (from) filter.createdAt.$gte = new Date(from)
      if (to) filter.createdAt.$lte = inclusiveDateEnd(to)
    }
    if (search) {
      const safeSearch = escapeRegex(String(search).slice(0, 100))
      filter.$or = [
        { orderNumber: { $regex: safeSearch, $options: 'i' } },
        { 'shippingAddress.phone': { $regex: safeSearch, $options: 'i' } },
      ]
    }
    const safePage = Math.max(1, Math.floor(Number(page) || 1))
    const safeLimit = Math.min(50, Math.max(1, Math.floor(Number(limit) || 20)))
    const skip = (safePage - 1) * safeLimit
    const [items, total] = await Promise.all([
      OrderModel.find(filter)
      .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .lean(),
      OrderModel.countDocuments(filter),
    ])
    return {
      items,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        pages: Math.ceil(total / safeLimit),
      },
    }
  }

  async function getAdminOrder(orderId) {
    let query = OrderModel.findById(orderId)
    if (query.populate) {
      query = query.populate('statusHistory.actorId', 'name')
    }
    const order = await query
    if (!order) throw new ApiError(404, 'Order not found')
    return order
  }

  async function updateTracking(orderId, tracking) {
    const order = await OrderModel.findById(orderId)
    if (!order) throw new ApiError(404, 'Order not found')
    order.tracking = {
      ...tracking,
      updatedAt: now(),
    }
    await order.save()
    return order
  }

  async function requestReturn(orderId, userId, reason) {
    const order = await OrderModel.findById(orderId)
    if (!order) throw new ApiError(404, 'Order not found')
    if (order.user?.toString() !== userId) {
      throw new ApiError(403, 'Order access denied')
    }
    if (order.returnRequest?.status === 'requested') return order
    if (order.returnRequest?.status) {
      throw new ApiError(409, 'Return request has already been reviewed')
    }
    if (!['delivered', 'completed'].includes(order.orderStatus)) {
      throw new ApiError(422, 'Only delivered or completed orders can be returned')
    }
    if (order.paymentStatus !== 'paid') {
      throw new ApiError(422, 'A paid order is required to request a return')
    }

    const requestedAt = now()
    const result = await OrderModel.updateOne(
      {
        _id: order.id,
        user: userId,
        orderStatus: { $in: ['delivered', 'completed'] },
        paymentStatus: 'paid',
        'returnRequest.status': null,
      },
      {
        $set: {
          returnRequest: {
            status: 'requested',
            reason: String(reason || '').trim(),
            requestedAt,
          },
        },
      },
    )
    if (result.modifiedCount !== 1) {
      const current = await OrderModel.findById(order.id)
      if (current?.returnRequest?.status === 'requested') return current
      throw new ApiError(409, 'Return request changed concurrently')
    }
    return OrderModel.findById(order.id)
  }

  async function cancelOrder(
    orderId,
    userId,
    actor = userId ? 'customer' : 'admin',
    note = 'Reservation released',
    action = 'cancel',
    reason,
  ) {
    const order = await OrderModel.findById(orderId)
    if (!order) throw new ApiError(404, 'Order not found')
    if (userId && order.user?.toString() !== userId) {
      throw new ApiError(403, 'Order access denied')
    }
    if (action === 'return') {
      return requestReturn(orderId, userId, reason)
    }
    if (!['pending', 'confirmed', 'processing'].includes(order.orderStatus)) {
      throw new ApiError(422, 'Order cannot be cancelled')
    }
    if (order.paymentStatus === 'paid') {
      throw new ApiError(
        409,
        order.paymentMethod === 'sslcommerz'
          ? 'A paid SSLCommerz order must be refunded through the payment provider before cancellation'
          : 'A paid order cannot be cancelled',
      )
    }
    if (order.stockReservationStatus !== 'reserved') {
      throw new ApiError(422, 'Order reservation is already released')
    }

    const cancelledAt = now()
    const historyEntry = createOrderStatusHistoryEntry({
      previousStatus: order.orderStatus,
      status: 'cancelled',
      actor,
      actorId: userId || undefined,
      note,
      at: cancelledAt,
    })
    const session = await mongooseInstance.startSession()
    try {
      await session.withTransaction(async () => {
        const orderUpdate = await OrderModel.updateOne(
          {
            _id: order.id,
            orderStatus: { $in: ['pending', 'confirmed', 'processing'] },
            paymentStatus: { $ne: 'paid' },
            stockReservationStatus: 'reserved',
          },
          {
            $set: {
              stockReservationStatus: 'released',
              orderStatus: 'cancelled',
              cancelledAt,
            },
            $push: { statusHistory: historyEntry },
          },
          { session },
        )
        if (orderUpdate.modifiedCount !== 1) {
          throw new ApiError(409, 'Order cancellation was already processed')
        }

        for (const item of order.items) {
          const variantId = aggregationId(item.variantId)
          const stockUpdate = await ProductModel.updateOne(
            {
              _id: item.product,
              variants: {
                $elemMatch: {
                  _id: variantId,
                  reservedQty: { $gte: item.quantity },
                },
              },
            },
            [
              {
                $set: {
                  variants: {
                    $map: {
                      input: '$variants',
                      as: 'variant',
                      in: {
                        $cond: [
                          { $eq: ['$$variant._id', variantId] },
                          {
                            $mergeObjects: [
                              '$$variant',
                              {
                                reservedQty: {
                                  $subtract: [
                                    '$$variant.reservedQty',
                                    item.quantity,
                                  ],
                                },
                              },
                            ],
                          },
                          '$$variant',
                        ],
                      },
                    },
                  },
                },
              },
            ],
            { session, updatePipeline: true },
          )
          if (stockUpdate.modifiedCount !== 1) {
            throw new ApiError(409, 'Order stock reservation is unavailable')
          }
          const currentVariant = await readVariantStock(
            item.product,
            item.variantId,
            session,
          )
          await InventoryMovementModel.create(
            [
              {
                product: item.product,
                variantId: item.variantId,
                order: order.id,
                type: 'release',
                quantity: item.quantity,
                stockOnHandBefore: currentVariant?.stockOnHand ?? 0,
                stockOnHandAfter: currentVariant?.stockOnHand ?? 0,
                reservedQtyBefore: (currentVariant?.reservedQty ?? 0) + item.quantity,
                reservedQtyAfter: currentVariant?.reservedQty ?? 0,
                actor,
                note,
              },
            ],
            { session },
          )
        }
        await releaseCouponRedemption(order.id, session)
      })
    } finally {
      await session.endSession()
    }
    const updatedOrder = await OrderModel.findById(order.id)
    if (actor !== 'system') {
      await notifyOrderStatus(updatedOrder, historyEntry)
    }
    return OrderModel.findById(order.id)
  }

  async function expireReservations() {
    const expired = await OrderModel.find({
      orderStatus: 'pending',
      paymentStatus: 'pending',
      stockReservationStatus: 'reserved',
      reservationExpiresAt: { $lte: now() },
    })
    let expiredCount = 0
    for (const order of expired) {
      try {
        await cancelOrder(order.id, null, 'system', 'Reservation expired')
        expiredCount += 1
      } catch (error) {
        if (![409, 422].includes(error.statusCode)) throw error
      }
    }
    return { expiredCount }
  }

  return {
    quote,
    createOrder,
    listUserOrders,
    getOrder,
    trackOrder,
    transitionOrder,
    listAdminOrders,
    getAdminOrder,
    updateTracking,
    cancelOrder,
    expireReservations,
  }
}

const orderService = createOrderService()

export const quoteCheckout = orderService.quote
export const createOrder = orderService.createOrder
export const listUserOrders = orderService.listUserOrders
export const getOrder = orderService.getOrder
export const trackOrder = orderService.trackOrder
export const transitionOrder = orderService.transitionOrder
export const listAdminOrders = orderService.listAdminOrders
export const getAdminOrder = orderService.getAdminOrder
export const updateTracking = orderService.updateTracking
export const cancelOrder = orderService.cancelOrder
export const expireReservations = orderService.expireReservations
