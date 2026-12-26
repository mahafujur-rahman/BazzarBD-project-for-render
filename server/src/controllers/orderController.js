import {
  cancelOrder,
  createOrder,
  getOrder,
  getAdminOrder,
  listAdminOrders,
  listUserOrders,
  quoteCheckout,
  trackOrder,
  transitionOrder,
  updateTracking,
} from '../services/orderService.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ApiResponse } from '../utils/ApiResponse.js'

export const quoteController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await quoteCheckout(req.body, req.user?.id),
    'Checkout quote calculated',
  ),
)

export const createOrderController = asyncHandler(async (req, res) => {
  const order = await createOrder({
    userId: req.user?.id,
    idempotencyKey: req.headers['idempotency-key'],
    payload: req.body,
  })
  return ApiResponse.send(
    res,
    order,
    order.receiptEmailStatus === 'sent'
      ? 'Order created and receipt email sent'
      : 'Order created, but receipt email delivery failed',
    201,
  )
})

export const ordersController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await listUserOrders(req.user.id),
    'Orders retrieved',
  ),
)

export const getOrderController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await getOrder(req.user.id, req.params.id),
    'Order retrieved',
  ),
)

export const cancelOrderController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await cancelOrder(
      req.params.id,
      req.user.id,
      undefined,
      undefined,
      req.body.action,
      req.body.reason,
    ),
    req.body.action === 'return'
      ? 'Return request submitted'
      : 'Order cancelled',
  ),
)

export const trackOrderController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await trackOrder(req.body),
    'Order tracking details retrieved',
  ),
)

export const adminOrderStatusController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await transitionOrder(
      req.params.id,
      req.body.status,
      req.user.id,
      req.body.note,
      req.body.action,
    ),
    'Order status updated',
  ),
)

export const adminOrdersController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await listAdminOrders({
      search: req.query.search,
      paymentStatus: req.query.paymentStatus,
      orderStatus: req.query.orderStatus,
      from: req.query.from,
      to: req.query.to,
      page: req.query.page === undefined ? undefined : Number(req.query.page),
      limit: req.query.limit === undefined ? undefined : Number(req.query.limit),
    }),
    'Admin orders retrieved',
  ),
)

export const adminOrderController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await getAdminOrder(req.params.id),
    'Admin order retrieved',
  ),
)

export const adminTrackingController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await updateTracking(req.params.id, req.body),
    'Tracking updated',
  ),
)
