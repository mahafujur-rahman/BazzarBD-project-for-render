import Category from '../models/Category.js'
import Product from '../models/Product.js'
import Order from '../models/Order.js'
import User from '../models/User.js'
import Coupon from '../models/Coupon.js'
import Payment from '../models/Payment.js'
import InventoryMovement from '../models/InventoryMovement.js'
import StoreSettings from '../models/StoreSettings.js'
import { ApiError } from '../utils/ApiError.js'
import { inclusiveDateEnd } from '../utils/dateRange.js'
import { adjustInventory } from './inventoryAdjustmentService.js'

export { adjustInventory }

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export async function createCategory(payload) {
  return Category.create(payload)
}

export async function createProduct(payload) {
  if (!payload.variants?.length) {
    throw new ApiError(422, 'A product requires at least one variant')
  }
  return Product.create(payload)
}

export async function updateOrderStatus(orderId, status) {
  const order = await Order.findByIdAndUpdate(
    orderId,
    { orderStatus: status },
    { new: true, runValidators: true },
  )
  if (!order) throw new ApiError(404, 'Order not found')
  return order
}

export async function listOrders() {
  return Order.find().sort({ createdAt: -1 }).limit(100).lean()
}

export async function dashboardStats() {
  const [users, products, orders, revenue] = await Promise.all([
    User.countDocuments({ role: 'customer' }),
    Product.countDocuments({ status: 'active', deletedAt: null }),
    Order.countDocuments(),
    Order.aggregate([
      { $match: { paymentStatus: 'paid' } },
      { $group: { _id: null, total: { $sum: '$pricing.grandTotal' } } },
    ]),
  ])

  return {
    users,
    products,
    orders,
    revenue: revenue[0]?.total || 0,
  }
}

export async function dashboardOverview({ from, to }) {
    const match = {}
    if (from || to) {
      match.createdAt = {}
      if (from) match.createdAt.$gte = new Date(from)
      if (to) match.createdAt.$lte = inclusiveDateEnd(to)
    }

    const [
      summary,
      returnedItems,
      topProducts,
      recentOrders,
      lowStock,
    ] = await Promise.all([
      Order.aggregate([
        { $match: match },
        {
          $group: {
            _id: null,
            grossOrderValue: { $sum: '$pricing.grandTotal' },
            collectedRevenue: {
              $sum: {
                $cond: [
                  { $eq: ['$paymentStatus', 'paid'] },
                  '$pricing.grandTotal',
                  0,
                ],
              },
            },
            pendingCOD: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$paymentMethod', 'cod'] },
                      { $eq: ['$paymentStatus', 'pending'] },
                    ],
                  },
                  '$pricing.grandTotal',
                  0,
                ],
              },
            },
            refunds: {
              $sum: {
                $cond: [
                  { $eq: ['$paymentStatus', 'refunded'] },
                  '$pricing.grandTotal',
                  0,
                ],
              },
            },
            orders: { $sum: 1 },
          },
        },
      ]),
      Order.aggregate([
        { $match: match },
        { $match: { orderStatus: 'returned' } },
        { $unwind: '$items' },
        {
          $group: {
            _id: null,
            returnedItems: { $sum: '$items.quantity' },
          },
        },
      ]),
      Order.aggregate([
        { $match: match },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.product',
            name: { $first: '$items.productName' },
            quantity: { $sum: '$items.quantity' },
            revenue: { $sum: '$items.lineTotal' },
          },
        },
        { $sort: { revenue: -1 } },
        { $limit: 5 },
      ]),
      Order.find(match)
        .sort({ createdAt: -1 })
        .limit(10)
        .select('orderNumber pricing paymentStatus orderStatus createdAt')
        .lean(),
      Product.find({ status: 'active', deletedAt: null })
        .select('name slug variants')
        .lean(),
    ])

    const lowStockItems = lowStock.flatMap((product) =>
      product.variants
        .filter(
          (variant) =>
            variant.stockOnHand - variant.reservedQty <=
            variant.lowStockThreshold,
        )
        .map((variant) => ({
          productId: product._id,
          productName: product.name,
          sku: variant.sku,
          available: variant.stockOnHand - variant.reservedQty,
          lowStockThreshold: variant.lowStockThreshold,
        })),
    )

    const result = summary[0] || {
      grossOrderValue: 0,
      collectedRevenue: 0,
      pendingCOD: 0,
      refunds: 0,
      orders: 0,
    }
    result.returnedItems = returnedItems[0]?.returnedItems || 0
    result.netCollectedRevenue =
      result.collectedRevenue - result.refunds
    return {
      ...result,
      topProducts,
      recentOrders,
      lowStock: lowStockItems,
    }
  }

export async function listCustomers({ search, page = 1, limit = 20 }) {
    const safePage = Math.max(1, Math.floor(Number(page) || 1))
    const safeLimit = Math.min(50, Math.max(1, Math.floor(Number(limit) || 20)))
    const filter = { role: 'customer', deletedAt: null }
    if (search) {
      const safeSearch = escapeRegex(String(search).slice(0, 100))
      filter.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { email: { $regex: safeSearch, $options: 'i' } },
        { phone: { $regex: safeSearch, $options: 'i' } },
      ]
    }
    const skip = (safePage - 1) * safeLimit
    const [items, total] = await Promise.all([
      User.find(filter)
        .select('name email phone status emailVerified createdAt lastLoginAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .lean(),
      User.countDocuments(filter),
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

  export async function getCustomer(customerId) {
    const customer = await User.findById(customerId)
      .select(
        'name email phone role status avatar addresses emailVerified phoneVerified createdAt updatedAt lastLoginAt',
      )
      .lean()
    if (!customer) throw new ApiError(404, 'Customer not found')
    if (customer.role !== 'customer') {
      throw new ApiError(404, 'Customer not found')
    }
    let orderQuery = Order.find({ user: customerId }).sort({ createdAt: -1 })
    if (orderQuery.populate) {
      orderQuery = orderQuery.populate('statusHistory.actorId', 'name')
    }
    const orders = await orderQuery
      .select(
        'orderNumber paymentMethod paymentStatus orderStatus createdAt updatedAt deliveredAt completedAt cancelledAt returnedAt pricing.grandTotal pricing.currency items.productName items.productSlug items.sku items.attributes items.image items.unitPrice items.quantity items.lineTotal shippingAddress statusHistory.previousStatus statusHistory.status statusHistory.actor statusHistory.actorId statusHistory.note statusHistory.at tracking.carrier tracking.trackingNumber tracking.updatedAt',
      )
      .lean()
    return { customer, orders }
  }

  export async function updateCustomerStatus(customerId, status) {
    const customer = await User.findOneAndUpdate(
      { _id: customerId, role: 'customer' },
      { status },
      { new: true, runValidators: true },
    ).select('name email phone status')
    if (!customer) throw new ApiError(404, 'Customer not found')
    return customer
  }

  export async function listInventory({ search, filter, page = 1, limit = 20 }) {
    const safePage = Math.max(1, Math.floor(Number(page) || 1))
    const safeLimit = Math.min(50, Math.max(1, Math.floor(Number(limit) || 20)))
    const query = { status: 'active', deletedAt: null }
    if (search) query.name = { $regex: escapeRegex(String(search).slice(0, 100)), $options: 'i' }
    const products = await Product.find(query)
      .select('name slug variants')
      .lean()
    const rows = products.flatMap((product) =>
      product.variants.map((variant) => ({
        productId: product._id,
        productName: product.name,
        sku: variant.sku,
        variantId: variant._id,
        stockOnHand: variant.stockOnHand,
        reservedQty: variant.reservedQty,
        available: variant.stockOnHand - variant.reservedQty,
        lowStockThreshold: variant.lowStockThreshold,
        isActive: variant.isActive,
      })),
    )
    const filtered = rows.filter((row) => {
      if (filter === 'low') {
        return row.available <= row.lowStockThreshold
      }
      if (filter === 'out') return row.available <= 0
      return true
    })
    const start = (safePage - 1) * safeLimit
    return {
      items: filtered.slice(start, start + safeLimit),
      pagination: {
        page: safePage,
        limit: safeLimit,
        total: filtered.length,
        pages: Math.ceil(filtered.length / safeLimit),
      },
    }
  }

export async function listInventoryMovements({ productId, variantId }) {
    const filter = {}
    if (productId) filter.product = productId
    if (variantId) filter.variantId = variantId
    return InventoryMovement.find(filter)
      .populate('product', 'name slug')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()
  }

export async function listPayments({
  search,
  gateway,
  status,
  recordType,
  page = 1,
  limit = 20,
}) {
    const safePage = Math.max(1, Math.floor(Number(page) || 1))
    const safeLimit = Math.min(50, Math.max(1, Math.floor(Number(limit) || 20)))
    const filter = {}
    if (search) filter.transactionId = { $regex: escapeRegex(String(search).slice(0, 100)), $options: 'i' }
    if (gateway) filter.gateway = gateway
    if (status) filter.status = status
    if (recordType === 'refund') filter.recordType = 'refund'
    if (recordType === 'payment') filter.recordType = { $in: ['payment', null] }
    const skip = (safePage - 1) * safeLimit
    const [items, total] = await Promise.all([
      Payment.find(filter)
        .populate('order', 'orderNumber user customerSnapshot')
        .populate('customer', 'name email')
        .select('-gatewaySessionKey -gatewayResponse')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit)
        .lean(),
      Payment.countDocuments(filter),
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

  export async function getSettings() {
    let settings = await StoreSettings.findOne().lean()
    if (!settings) settings = await StoreSettings.create({})
    return settings
  }

  export async function updateSettings(payload) {
    const allowed = [
      'storeName',
      'contactEmail',
      'contactPhone',
      'logoUrl',
      'minimumOrderAmount',
      'lowStockThreshold',
      'deliveryFee',
      'deliveryDaysMin',
      'deliveryDaysMax',
      'enabledPaymentMethods',
    ]
    const safePayload = Object.fromEntries(
      allowed
        .filter((field) => payload[field] !== undefined)
        .map((field) => [field, payload[field]]),
    )
    if (payload.seo !== undefined) {
      safePayload.seo = Object.fromEntries(
        ['title', 'description', 'keywords']
          .filter((field) => payload.seo?.[field] !== undefined)
          .map((field) => [field, payload.seo[field]]),
      )
    }
    if (payload.socialLinks !== undefined) {
      safePayload.socialLinks = Object.fromEntries(
        ['facebook', 'instagram', 'youtube']
          .filter((field) => payload.socialLinks?.[field] !== undefined)
          .map((field) => [field, payload.socialLinks[field]]),
      )
    }
    let settings = await StoreSettings.findOne()
    const minDays = safePayload.deliveryDaysMin ??
      settings?.deliveryDaysMin ??
      2
    const maxDays = safePayload.deliveryDaysMax ??
      settings?.deliveryDaysMax ??
      3
    if (maxDays < minDays) {
      throw new ApiError(
        422,
        'Maximum delivery days cannot be less than minimum delivery days',
      )
    }
    if (!settings) settings = await StoreSettings.create(safePayload)
    else {
      Object.assign(settings, safePayload)
      await settings.save()
    }
    return settings
}

export async function createCoupon(payload) {
  return Coupon.create(payload)
}
