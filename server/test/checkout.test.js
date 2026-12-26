import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/test'
process.env.JWT_ACCESS_SECRET = 'test-access-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const [
  { createOrderService },
  { default: Order },
  { default: User },
  { default: StoreSettings },
  { signAccessToken },
  { createApp },
] = await Promise.all([
  import('../src/services/orderService.js'),
  import('../src/models/Order.js'),
  import('../src/models/User.js'),
  import('../src/models/StoreSettings.js'),
  import('../src/utils/jwt.js'),
  import('../src/app.js'),
])

function fakeSession() {
  return {
    async withTransaction(callback) {
      await callback()
    },
    async endSession() {},
  }
}

function pricingResult() {
  return {
    snapshots: [
      {
        product: 'product-1',
        productName: 'Phone',
        productSlug: 'phone',
        variantId: 'variant-1',
        sku: 'PHONE-1',
        attributes: [],
        image: {},
        unitPrice: 100,
        quantity: 1,
        lineTotal: 100,
        stockOnHandBefore: 5,
        reservedQtyBefore: 0,
      },
    ],
    pricing: {
      subtotal: 100,
      deliveryFee: 60,
      discount: 0,
      tax: 0,
      grandTotal: 160,
      currency: 'BDT',
    },
    couponSnapshot: null,
    delivery: {
      deliveryFee: 60,
      estimatedDaysMin: 2,
      estimatedDaysMax: 3,
      enabledPaymentMethods: ['cod', 'sslcommerz'],
    },
  }
}

function createHarness(options = {}) {
  const orders = []
  const movements = []
  const productUpdates = []
  const sentReceipts = []
  const sentStatusEmails = []
  const sentCompletionReceipts = []
  const refunds = []
  const PaymentModel = {
    async findOne(filter) {
      if (filter.status === 'paid') return options.paidPayment || null
      if (filter.recordType === 'refund' && filter.order) {
        return refunds.find((refund) =>
          String(refund.order) === String(filter.order),
        ) || null
      }
      if (filter.refundOf) {
        return refunds.find((refund) =>
          String(refund.refundOf) === String(filter.refundOf),
        ) || null
      }
      return null
    },
    async create(values) {
      const refund = {
        ...values[0],
        id: `refund-${refunds.length + 1}`,
        _id: `refund-${refunds.length + 1}`,
      }
      refunds.push(refund)
      return [refund]
    },
    async countDocuments() {
      return 1
    },
    async updateOne(filter, update) {
      const refund = refunds.find((entry) =>
        String(entry.id) === String(filter._id),
      )
      if (!refund || refund.refundStatus === 'completed') {
        return { modifiedCount: 0 }
      }
      Object.assign(refund, update.$set)
      return { modifiedCount: 1 }
    },
  }
  const ProductModel = {
    async findById(productId) {
      const variant = {
        _id: 'variant-1',
        id: 'variant-1',
        isActive: true,
        stockOnHand: 5,
        reservedQty: 0,
        price: 100,
        sku: 'PHONE-1',
        attributes: [],
      }
      const variants = [variant]
      variants.id = (variantId) =>
        variants.find((entry) => String(entry._id) === String(variantId))
      return {
        id: productId,
        name: 'Phone',
        slug: 'phone',
        status: 'active',
        images: [],
        variants,
      }
    },
    async updateOne(filter, update, options) {
      productUpdates.push({ filter, update, options })
      return { modifiedCount: 1 }
    },
  }
  const OrderModel = {
    async findOne(filter) {
      const result = orders.find((order) => {
        if (filter.idempotencyKey) {
          return order.idempotencyKey === filter.idempotencyKey
        }
        if (filter.$and) {
          const emailRegex = filter.$and[0].$or[0]['customerSnapshot.email']
          const shippingPhone = filter.$and[1].$or[0]['shippingAddress.phone']
          const customerPhone = filter.$and[1].$or[1]['customerSnapshot.phone']
          const emailMatches = filter.$and[0].$or.some((condition) => {
            const [path, regex] = Object.entries(condition)[0]
            const value = path === 'customerSnapshot.email'
              ? order.customerSnapshot?.email
              : order.shippingAddress?.email
            return regex.test(value || '')
          })
          return (
            order.orderNumber === filter.orderNumber &&
            (emailRegex.test(order.customerSnapshot?.email || '') ||
              emailMatches) &&
            (order.shippingAddress?.phone === shippingPhone ||
              order.customerSnapshot?.phone === customerPhone)
          )
        }
        return (
          order.orderNumber === filter.orderNumber &&
          order.guestAccessTokenHash === filter.guestAccessTokenHash &&
          order.shippingAddress?.phone === filter['shippingAddress.phone']
        )
      })
      return result || null
    },
    async create(values) {
      const order = {
        ...values[0],
        id: 'order-1',
        _id: 'order-1',
        toObject() {
          return { ...this }
        },
      }
      orders.push(order)
      return [order]
    },
    async findById(id) {
      return orders.find((order) => order.id === id) || null
    },
    async find(filter) {
      return orders.filter((order) =>
        order.orderStatus === filter.orderStatus &&
        order.paymentStatus === filter.paymentStatus &&
        order.stockReservationStatus === filter.stockReservationStatus &&
        order.reservationExpiresAt <= filter.reservationExpiresAt.$lte,
      )
    },
    async updateOne(filter, update) {
      const order = orders.find((entry) => entry.id === filter._id)
      if (!order) return { modifiedCount: 0 }
      if (filter.orderStatus && typeof filter.orderStatus === 'string' && order.orderStatus !== filter.orderStatus) {
        return { modifiedCount: 0 }
      }
      if (filter.orderStatus?.$in && !filter.orderStatus.$in.includes(order.orderStatus)) {
        return { modifiedCount: 0 }
      }
      if (filter.stockReservationStatus && order.stockReservationStatus !== filter.stockReservationStatus) {
        return { modifiedCount: 0 }
      }
      if (filter.paymentStatus?.$ne === 'paid' && order.paymentStatus === 'paid') {
        return { modifiedCount: 0 }
      }
      if (
        filter.paymentStatus?.$in &&
        !filter.paymentStatus.$in.includes(order.paymentStatus)
      ) {
        return { modifiedCount: 0 }
      }
      if (
        filter['statusHistory._id'] &&
        !order.statusHistory.some((entry) =>
          String(entry._id) === String(filter['statusHistory._id']),
        )
      ) {
        return { modifiedCount: 0 }
      }
      Object.assign(order, update.$set || {})
      if (update.$push?.statusHistory) order.statusHistory.push(update.$push.statusHistory)
      for (const [path, value] of Object.entries(update.$set || {})) {
        if (!path.startsWith('statusHistory.$.')) continue
        const entry = order.statusHistory.find((item) =>
          String(item._id) === String(filter['statusHistory._id']),
        )
        if (entry) entry[path.slice('statusHistory.$.'.length)] = value
      }
      for (const [path, value] of Object.entries(update.$set || {})) {
        if (path === 'returnRequest.status') {
          order.returnRequest.status = value
        }
      }
      return { modifiedCount: 1 }
    },
  }
  const InventoryMovementModel = {
    async create(values) {
      movements.push(values[0])
      return values
    },
  }
  const CartModel = {
    async updateOne() {},
  }
  const mongoose = {
    async startSession() {
      return fakeSession()
    },
  }
  const UserModel = {
    findById() {
      const result = {
        name: 'Synthetic Customer',
        email: 'customer@example.test',
        phone: '+8801712345678',
        role: 'customer',
        status: 'active',
        emailVerified: options.emailVerified !== false,
      }
      const query = {
        select() { return query },
        session() { return Promise.resolve(result) },
        then(resolve, reject) { return Promise.resolve(result).then(resolve, reject) },
      }
      return query
    },
  }
  const service = createOrderService({
    OrderModel,
    ProductModel,
    UserModel,
    CartModel,
    InventoryMovementModel,
    PaymentModel,
    mongoose,
    releaseRedemption: async () => {},
    createOrderReceiptPdf: async () => Buffer.from('%PDF-test'),
    sendOrderReceiptEmail: options.sendOrderReceiptEmail ||
      (async (receipt) => {
        sentReceipts.push(receipt)
      }),
    sendOrderStatusEmail: options.sendOrderStatusEmail ||
      (async (message) => {
        sentStatusEmails.push(message)
      }),
    sendOrderCompletionReceiptEmail: options.sendOrderCompletionReceiptEmail ||
      (async (message) => {
        sentCompletionReceipts.push(message)
      }),
    logger: { error() {} },
    quoteDelivery: options.quoteDelivery,
    pricingCalculator: options.useDefaultPricing
      ? undefined
      : options.pricingCalculator || (async () => pricingResult()),
  })
  return {
    service,
    orders,
    movements,
    productUpdates,
    sentReceipts,
    sentStatusEmails,
    sentCompletionReceipts,
    refunds,
  }
}

test('order creation API rejects unauthenticated callers', async () => {
  const app = createApp({ rateLimitOptions: { windowMs: 60_000, max: 10 } })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()

  try {
    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/orders`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      },
    )
    assert.equal(response.status, 401)
    assert.equal((await response.json()).message, 'Authentication required')
  } finally {
    server.close()
    await once(server, 'close')
  }
})

test('admin settings accepts empty optional email and logo fields', async () => {
  const originalFindUser = User.findById
  const originalFindSettings = StoreSettings.findOne
  const settings = {
    storeName: 'BazaarBD',
    deliveryDaysMin: 2,
    deliveryDaysMax: 3,
    async save() {},
  }
  User.findById = () => {
    const user = {
      id: 'admin-1',
      role: 'admin',
      status: 'active',
      deletedAt: null,
    }
    const query = {
      select() { return query },
      then(resolve, reject) { return Promise.resolve(user).then(resolve, reject) },
    }
    return query
  }
  StoreSettings.findOne = async () => settings

  const app = createApp({ rateLimitOptions: { windowMs: 60_000, max: 100 } })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()

  try {
    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/admin/settings`,
      {
        method: 'PATCH',
        headers: {
          authorization: `Bearer ${signAccessToken({ id: 'admin-1', role: 'admin' })}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          storeName: 'BazaarBD',
          contactEmail: '',
          logoUrl: '',
          minimumOrderAmount: 0,
          lowStockThreshold: 5,
          deliveryFee: 60,
          deliveryDaysMin: 2,
          deliveryDaysMax: 3,
          enabledPaymentMethods: ['cod', 'sslcommerz'],
          seo: { title: '', description: '', keywords: [] },
          socialLinks: { facebook: '', instagram: '', youtube: '' },
        }),
      },
    )
    assert.equal(response.status, 200)
  } finally {
    User.findById = originalFindUser
    StoreSettings.findOne = originalFindSettings
    await new Promise((resolve) => server.close(resolve))
  }
})

test('public order tracking applies its dedicated request limit', async () => {
  const app = createApp()
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()

  try {
    const url = `http://127.0.0.1:${address.port}/api/v1/orders/track`
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber: '', email: 'invalid', phone: '' }),
      })
      assert.equal(response.status, 422)
    }

    const limited = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderNumber: '', email: 'invalid', phone: '' }),
    })
    assert.equal(limited.status, 429)
    assert.equal((await limited.json()).message, 'Too many requests')
  } finally {
    server.close()
    await once(server, 'close')
  }
})

test('checkout quote rejects invalid phone and ignores frontend amount fields', async () => {
  const { service } = createHarness()
  await assert.rejects(
    service.quote({
      items: [
        {
          productId: '507f1f77bcf86cd799439011',
          variantId: '507f1f77bcf86cd799439012',
          quantity: 1,
          unitPrice: 1,
          deliveryFee: 1,
          total: 1,
        },
      ],
      address: {
        recipientName: 'Test',
        phone: '01212345678',
        division: 'Dhaka',
        district: 'Dhaka',
        upazila: 'Dhanmondi',
        area: 'Dhanmondi',
        fullAddress: 'Test address',
      },
    }),
    /valid Bangladesh mobile/,
  )

  const result = await service.quote({
    items: [
      {
        productId: '507f1f77bcf86cd799439011',
        variantId: '507f1f77bcf86cd799439012',
        quantity: 1,
        unitPrice: 1,
        deliveryFee: 1,
        total: 1,
      },
    ],
    address: {
      recipientName: 'Test',
      phone: '01712345678',
      email: 'guest@example.com',
      division: 'Dhaka',
      district: 'Dhaka',
      upazila: 'Dhanmondi',
      area: 'Dhanmondi',
      fullAddress: 'Test address',
    },
  })
  assert.equal(result.pricing.grandTotal, 160)
  assert.equal(result.pricing.deliveryFee, 60)
})

test('checkout pricing uses a flat delivery quote independent of address zones', async () => {
  const deliveryQuote = {
    deliveryFee: 75,
    estimatedDaysMin: 2,
    estimatedDaysMax: 4,
  }
  const product = {
    id: 'product-1',
    name: 'Phone',
    slug: 'phone',
    status: 'active',
    images: [],
    variants: {
      id: (id) => ({
        id,
        isActive: true,
        stockOnHand: 5,
        reservedQty: 0,
        price: 100,
        sku: 'PHONE-1',
        attributes: [],
      }),
    },
  }
  const service = createOrderService({
    ProductModel: { findById: async () => product },
    quoteDelivery: async () => deliveryQuote,
  })

  test('order creation rejects a disabled payment method', async () => {
    const { service } = createHarness({
      pricingCalculator: async () => ({
        ...pricingResult(),
        delivery: {
          ...pricingResult().delivery,
          enabledPaymentMethods: ['cod'],
        },
      }),
    })

    await assert.rejects(
      service.createOrder({
        userId: null,
        idempotencyKey: 'disabled-payment-key',
        payload: {
          items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
          address: {
            recipientName: 'Guest',
            phone: '01712345678',
            email: 'guest@example.com',
            division: 'Dhaka',
            district: 'Dhaka',
            upazila: 'Dhanmondi',
            area: 'Dhanmondi',
            fullAddress: 'Address',
          },
          paymentMethod: 'sslcommerz',
        },
      }),
      /payment method is not enabled/,
    )
  })
  const quote = await service.quote({
    items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
    address: {
      recipientName: 'Customer',
      phone: '01712345678',
      email: 'customer@example.com',
      division: 'Chattogram',
      district: 'Coxs Bazar',
      upazila: 'Teknaf',
      area: 'Test area',
      fullAddress: 'Test address',
    },
  }, 'customer-1')

  assert.equal(quote.pricing.subtotal, 100)
  assert.equal(quote.pricing.deliveryFee, 75)
  assert.equal(quote.pricing.grandTotal, 175)
  assert.deepEqual(quote.delivery, deliveryQuote)
})

test('checkout order stores the flat delivery fee and estimate without a zone reference', async () => {
  const { createDeliveryService } = await import('../src/services/deliveryService.js')
  const deliveryService = createDeliveryService({
    StoreSettingsModel: {
      findOne: () => ({ lean: async () => null }),
    },
  })
  const { service, orders } = createHarness({
    useDefaultPricing: true,
    quoteDelivery: deliveryService.quoteDelivery,
  })
  const order = await service.createOrder({
    idempotencyKey: 'flat-delivery-order',
    payload: {
      items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
      address: {
        recipientName: 'Guest',
        phone: '01712345678',
        email: 'guest@example.com',
        division: 'Dhaka',
        district: 'Dhaka',
        upazila: 'Dhanmondi',
        area: 'Dhanmondi',
        fullAddress: 'Address',
      },
      paymentMethod: 'cod',
    },
  })

  assert.equal(order.pricing.deliveryFee, 60)
  assert.equal(order.pricing.grandTotal, 160)
  assert.deepEqual(orders[0].deliverySnapshot, {
    charge: 60,
    estimatedDaysMin: 2,
    estimatedDaysMax: 3,
  })
  assert.equal('deliveryZone' in orders[0], false)
  assert.equal('name' in orders[0].deliverySnapshot, false)
})

test('guest coupon identity always comes from normalized delivery phone', async () => {
  let quoteArguments
  const { service } = createHarness({
    pricingCalculator: async (...args) => {
      quoteArguments = args
      return pricingResult()
    },
  })
  await service.quote({
    items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
    address: {
      recipientName: 'Guest', phone: '01712345678', division: 'Dhaka',
      email: 'guest@example.com', district: 'Dhaka', upazila: 'Dhanmondi',
      area: 'Dhanmondi', fullAddress: 'Address',
    },
    guestPhone: '01812345678',
  })
  assert.equal(quoteArguments[4], '+8801712345678')
})

test('guest/customer order creation emails a PDF receipt after committing', async () => {
  const { service, orders, movements, productUpdates, sentReceipts } = createHarness()
  const order = await service.createOrder({
    userId: null,
    idempotencyKey: 'idem-1',
    payload: {
      items: [
        {
          productId: 'product-1',
          variantId: 'variant-1',
          quantity: 1,
        },
      ],
      address: {
        recipientName: 'Guest',
        phone: '01712345678',
        email: 'guest@example.com',
        division: 'Dhaka',
        district: 'Dhaka',
        upazila: 'Dhanmondi',
        area: 'Dhanmondi',
        fullAddress: 'Guest address',
      },
      paymentMethod: 'cod',
    },
  })

  assert.equal(orders.length, 1)
  assert.equal(movements.length, 1)
  assert.equal(movements[0].type, 'reserve')
  assert.equal(order.paymentStatus, 'pending')
  assert.equal(order.orderStatus, 'pending')
  assert.equal(order.guestAccessToken.length, 64)
  assert.equal(order.customerSnapshot.email, 'guest@example.com')
  assert.equal(order.receiptEmailStatus, 'sent')
  assert.equal(sentReceipts.length, 1)
  assert.equal(sentReceipts[0].to, 'guest@example.com')
  assert.equal(sentReceipts[0].receiptPdf.toString(), '%PDF-test')
  assert.equal(Object.hasOwn(order, 'guestAccessTokenHash'), false)
  assert.equal(productUpdates[0].options.updatePipeline, true)
  assert.equal(productUpdates[0].filter.status, 'active')
  assert.deepEqual(productUpdates[0].filter.variants.$elemMatch, {
    _id: 'variant-1',
    isActive: true,
  })
})

test('guest orders require an email and receipt delivery failure does not undo the order', async () => {
  const { service, orders } = createHarness({
    sendOrderReceiptEmail: async () => {
      throw new Error('SMTP unavailable')
    },
  })
  const payload = {
    items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
    address: {
      recipientName: 'Guest',
      phone: '01712345678',
      division: 'Dhaka',
      district: 'Dhaka',
      upazila: 'Dhanmondi',
      area: 'Dhanmondi',
      fullAddress: 'Guest address',
    },
    paymentMethod: 'cod',
  }

  await assert.rejects(
    service.createOrder({
      userId: null,
      idempotencyKey: 'missing-email',
      payload,
    }),
    /Email is required for guest order confirmation/,
  )

  const order = await service.createOrder({
    userId: null,
    idempotencyKey: 'mail-failure',
    payload: {
      ...payload,
      address: { ...payload.address, email: 'guest@example.com' },
    },
  })
  assert.equal(orders.length, 1)
  assert.equal(order.receiptEmailStatus, 'failed')
  assert.equal(order.paymentStatus, 'pending')
})

test('unverified customers cannot place orders', async () => {
  const { service, orders } = createHarness({ emailVerified: false })
  await assert.rejects(
    service.createOrder({
      userId: 'customer-1',
      idempotencyKey: 'unverified-key',
      payload: {
        items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
        address: {
          recipientName: 'Customer',
          phone: '01712345678',
          division: 'Dhaka',
          district: 'Dhaka',
          upazila: 'Dhanmondi',
          area: 'Dhanmondi',
          fullAddress: 'Address',
        },
        paymentMethod: 'cod',
      },
    }),
    /verify your email address/,
  )
  assert.equal(orders.length, 0)
})

test('order idempotency replays only to the same customer and guest token holder', async () => {
  const customerHarness = createHarness()
  const payload = {
    items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
    address: {
      recipientName: 'Customer', phone: '01712345678', division: 'Dhaka',
      district: 'Dhaka', upazila: 'Dhanmondi', area: 'Dhanmondi', fullAddress: 'Address',
    },
    paymentMethod: 'cod',
  }
  const first = await customerHarness.service.createOrder({
    userId: 'customer-1',
    idempotencyKey: 'same-key',
    payload: {
      ...payload,
      customerSnapshot: { name: 'Forged Name', email: 'forged@example.test' },
    },
  })
  const replay = await customerHarness.service.createOrder({
    userId: 'customer-1', idempotencyKey: 'same-key', payload,
  })
  assert.equal(first.id, replay.id)
  assert.equal(first.customerSnapshot.name, 'Synthetic Customer')
  assert.equal(customerHarness.orders.length, 1)
  assert.equal(customerHarness.sentReceipts.length, 1)
  assert.equal(customerHarness.sentReceipts[0].to, 'customer@example.test')
  await assert.rejects(
    customerHarness.service.createOrder({
      userId: 'customer-2', idempotencyKey: 'same-key', payload,
    }),
    /belongs to another checkout/,
  )

  const guestHarness = createHarness()
  const guestToken = 'a'.repeat(64)
  const guestPayload = {
    ...payload,
    address: { ...payload.address, email: 'guest@example.com' },
    guestAccessToken: guestToken,
  }
  const guestOrder = await guestHarness.service.createOrder({
    userId: null, idempotencyKey: 'guest-key', payload: guestPayload,
  })
  const guestReplay = await guestHarness.service.createOrder({
    userId: null, idempotencyKey: 'guest-key', payload: guestPayload,
  })
  assert.equal(guestReplay.guestAccessToken, guestToken)
  assert.equal(Object.hasOwn(guestReplay, 'guestAccessTokenHash'), false)
  await assert.rejects(
    guestHarness.service.createOrder({
      userId: null,
      idempotencyKey: 'guest-key',
      payload: { ...guestPayload, guestAccessToken: 'b'.repeat(64) },
    }),
    /credentials do not match/,
  )
  assert.equal(guestOrder.id, guestReplay.id)
  assert.equal(guestHarness.sentReceipts.length, 1)
})

test('cancellation releases stock once, records history, and notifies the customer', async () => {
  const {
    service,
    orders,
    movements,
    productUpdates,
    sentStatusEmails,
  } = createHarness()
  const order = await service.createOrder({
    userId: null,
    idempotencyKey: 'lifecycle-key',
    payload: {
      items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
      address: {
        recipientName: 'Guest', phone: '01712345678', division: 'Dhaka',
        email: 'guest@example.com', district: 'Dhaka', upazila: 'Dhanmondi',
        area: 'Dhanmondi', fullAddress: 'Address',
      },
      paymentMethod: 'cod',
    },
  })
  await service.cancelOrder(order.id, null, 'admin-1', 'Customer requested cancellation')
  const cancellation = orders[0].statusHistory.at(-1)
  assert.equal(orders[0].orderStatus, 'cancelled')
  assert.equal(orders[0].stockReservationStatus, 'released')
  assert.equal(cancellation.previousStatus, 'pending')
  assert.equal(cancellation.status, 'cancelled')
  assert.equal(cancellation.actor, 'admin-1')
  assert.equal(cancellation.note, 'Customer requested cancellation')
  assert.equal(cancellation.at.getTime(), orders[0].cancelledAt.getTime())
  assert.equal(cancellation.notificationStatus, 'sent')
  assert.equal(sentStatusEmails.at(-1).historyEntry.status, 'cancelled')
  assert.equal(movements.filter((movement) => movement.type === 'release').length, 1)
  await assert.rejects(service.cancelOrder(order.id), /cannot be cancelled/)
  await assert.rejects(
    service.transitionOrder(order.id, 'shipped', 'admin-1'),
    /Invalid order status transition/,
  )
  const releasePipeline = productUpdates.find((update) =>
    Array.isArray(update.update) &&
    update.filter.variants?.$elemMatch?.reservedQty?.$gte === 1,
  )
  assert.equal(releasePipeline.options.updatePipeline, true)
  assert.equal(productUpdates.filter((update) =>
    update.filter.variants?.$elemMatch?.reservedQty?.$gte === 1,
  ).length, 1)
})

test('paid SSLCommerz orders cannot be cancelled before a confirmed refund', async () => {
  const { service, orders, movements } = createHarness()
  const order = await service.createOrder({
    userId: null,
    idempotencyKey: 'paid-cancel-key',
    payload: {
      items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
      address: {
        recipientName: 'Guest', phone: '01712345678', division: 'Dhaka',
        email: 'guest@example.com', district: 'Dhaka', upazila: 'Dhanmondi',
        area: 'Dhanmondi', fullAddress: 'Address',
      },
      paymentMethod: 'sslcommerz',
    },
  })
  orders[0].paymentStatus = 'paid'

  await assert.rejects(
    service.cancelOrder(order.id),
    /must be refunded through the payment provider/,
  )

  assert.equal(orders[0].orderStatus, 'pending')
  assert.equal(orders[0].paymentStatus, 'paid')
  assert.equal(movements.filter((movement) => movement.type === 'release').length, 0)
})

test('expired unpaid reservations are released once', async () => {
  const { service, orders, movements } = createHarness()
  await service.createOrder({
    userId: null,
    idempotencyKey: 'expired-key',
    payload: {
      items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
      address: {
        recipientName: 'Guest', phone: '01712345678', division: 'Dhaka',
        email: 'guest@example.com', district: 'Dhaka', upazila: 'Dhanmondi',
        area: 'Dhanmondi', fullAddress: 'Address',
      },
      paymentMethod: 'cod',
    },
  })
  orders[0].reservationExpiresAt = new Date(0)
  assert.deepEqual(await service.expireReservations(), { expiredCount: 1 })
  assert.deepEqual(await service.expireReservations(), { expiredCount: 0 })
  assert.equal(movements.filter((movement) => movement.type === 'release').length, 1)
  assert.equal(orders[0].statusHistory.at(-1).note, 'Reservation expired')
})

test('return approval creates one pending refund and rejection creates none', async () => {
  const harness = createHarness({
    paidPayment: {
      id: 'payment-1',
      gateway: 'sslcommerz',
      transactionId: 'SSL-REAL-1',
      attemptNumber: 1,
      amount: 160,
      currency: 'BDT',
    },
  })

  test('admin refund completion action passes status-route validation', async () => {
    const app = createApp({ rateLimitOptions: { windowMs: 60_000, max: 100 } })
    const server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()

    try {
      const response = await fetch(
        `http://127.0.0.1:${address.port}/api/v1/admin/orders/507f1f77bcf86cd799439011/status`,
        {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'complete_refund' }),
        },
      )
      assert.notEqual(response.status, 422)
    } finally {
      await new Promise((resolve) => server.close(resolve))
    }
  })
  const order = {
    id: 'return-order-1',
    _id: 'return-order-1',
    user: 'customer-1',
    orderNumber: 'BD-RETURN-1',
    orderStatus: 'delivered',
    paymentStatus: 'paid',
    paymentMethod: 'sslcommerz',
    stockReservationStatus: 'committed',
    items: [{
      product: 'product-1',
      variantId: 'variant-1',
      quantity: 1,
    }],
    pricing: { grandTotal: 160, currency: 'BDT' },
    customerSnapshot: { email: 'customer@example.test' },
    statusHistory: [],
  }
  harness.orders.push(order)

  await harness.service.cancelOrder(
    order.id,
    'customer-1',
    undefined,
    undefined,
    'return',
    'Damaged item',
  )
  assert.equal(order.returnRequest.status, 'requested')

  await harness.service.transitionOrder(
    order.id,
    'returned',
    'admin-1',
    'Approved',
  )
  assert.equal(order.orderStatus, 'returned')
  assert.equal(order.paymentStatus, 'paid')
  assert.equal(order.returnRequest.status, 'approved')
  assert.equal(harness.refunds.length, 1)
  assert.equal(harness.refunds[0].transactionId, 'SSL-REAL-1')
  assert.equal(harness.refunds[0].attemptNumber, 2)
  assert.equal(harness.refunds[0].amount, 160)
  assert.equal(harness.refunds[0].status, 'pending')
  assert.equal(harness.refunds[0].refundStatus, 'pending')
  assert.equal(
    harness.movements.filter((movement) => movement.type === 'restock').length,
    1,
  )

  await harness.service.transitionOrder(
    order.id,
    'returned',
    'admin-1',
    'Approved again',
  )
  assert.equal(harness.refunds.length, 1)
  assert.equal(
    harness.movements.filter((movement) => movement.type === 'restock').length,
    1,
  )

  const rejectedOrder = {
    ...order,
    id: 'return-order-2',
    _id: 'return-order-2',
    orderNumber: 'BD-RETURN-2',
    orderStatus: 'completed',
    returnRequest: { status: 'requested', reason: 'Not needed' },
  }
  harness.orders.push(rejectedOrder)
  await harness.service.transitionOrder(
    rejectedOrder.id,
    undefined,
    'admin-1',
    'Rejected',
    'reject_return',
  )
  assert.equal(rejectedOrder.returnRequest.status, 'rejected')
  assert.equal(harness.refunds.length, 1)

  await harness.service.transitionOrder(
    order.id,
    undefined,
    'admin-1',
    undefined,
    'complete_refund',
  )
  assert.equal(order.paymentStatus, 'refunded')
  assert.equal(harness.refunds[0].status, 'refunded')
  assert.equal(harness.refunds[0].refundStatus, 'completed')
  assert.ok(harness.refunds[0].refundedAt)

  await harness.service.transitionOrder(
    order.id,
    undefined,
    'admin-1',
    undefined,
    'complete_refund',
  )
  assert.equal(harness.refunds.length, 1)
})

test('prepaid orders advance through each stage with durable status notifications', async () => {
  const {
    service,
    orders,
    movements,
    productUpdates,
    sentStatusEmails,
    sentCompletionReceipts,
  } = createHarness()
  const order = await service.createOrder({
    userId: null,
    idempotencyKey: 'online-pending-key',
    payload: {
      items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
      address: {
        recipientName: 'Guest', phone: '01712345678', division: 'Dhaka',
        email: 'guest@example.com', district: 'Dhaka', upazila: 'Dhanmondi',
        area: 'Dhanmondi', fullAddress: 'Address',
      },
      paymentMethod: 'sslcommerz',
    },
  })
  assert.equal(order.paymentStatus, 'pending')
  orders[0].paymentStatus = 'paid'
  await service.transitionOrder(order.id, 'confirmed', 'admin-1', 'Confirmed')
  await service.transitionOrder(order.id, 'processing', 'admin-1', 'Processing')
  await service.transitionOrder(order.id, 'shipped', 'admin-1', 'Courier pickup')
  assert.equal(orders[0].orderStatus, 'shipped')
  assert.equal(orders[0].stockReservationStatus, 'committed')
  const productPipelines = productUpdates.filter((update) => Array.isArray(update.update))
  assert.deepEqual(productPipelines.map((update) => update.options.updatePipeline), [true, true])
  const shippedHistory = orders[0].statusHistory.find((entry) => entry.status === 'shipped')
  assert.equal(shippedHistory.previousStatus, 'processing')
  assert.equal(shippedHistory.note, 'Courier pickup')
  assert.equal(shippedHistory.notificationStatus, 'sent')
  assert.equal(
    sentStatusEmails.find((message) => message.historyEntry.status === 'shipped').to,
    'guest@example.com',
  )
  assert.equal(movements.filter((movement) => movement.type === 'commit').length, 1)
  await service.transitionOrder(order.id, 'out_for_delivery', 'admin-1', 'At destination')
  await service.transitionOrder(order.id, 'delivered', 'admin-1', 'Delivered')
  assert.equal(orders[0].orderStatus, 'delivered')
  await service.transitionOrder(order.id, 'completed', 'admin-1', 'Completed')
  assert.equal(orders[0].orderStatus, 'completed')
  assert.equal(orders[0].statusHistory.at(-1).previousStatus, 'delivered')
  assert.equal(orders[0].statusHistory.at(-1).actor, 'admin-1')
  assert.equal(orders[0].statusHistory.at(-1).notificationStatus, 'sent')
  assert.ok(orders[0].completedAt instanceof Date)
  assert.equal(orders[0].completionReceiptEmailStatus, 'sent')
  assert.ok(orders[0].completionReceiptEmailSentAt instanceof Date)
  assert.equal(sentCompletionReceipts.length, 1)
  assert.equal(sentCompletionReceipts[0].to, 'guest@example.com')
  assert.equal(sentCompletionReceipts[0].receiptPdf.toString(), '%PDF-test')
  assert.equal(sentStatusEmails.length, 6)
  await assert.rejects(
    service.transitionOrder(order.id, 'processing', 'admin-1', 'Invalid reverse transition'),
    /Invalid order status transition/,
  )
  assert.equal(sentStatusEmails.length, 6)
  assert.equal(sentCompletionReceipts.length, 1)
})

test('completion receipt email failure is recorded without undoing completion', async () => {
  const { service, orders } = createHarness({
    sendOrderCompletionReceiptEmail: async () => {
      throw new Error('SMTP unavailable')
    },
  })
  const order = await service.createOrder({
    userId: null,
    idempotencyKey: 'completion-email-failure',
    payload: {
      items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
      address: {
        recipientName: 'Guest', phone: '01712345678', division: 'Dhaka',
        email: 'guest@example.com', district: 'Dhaka', upazila: 'Dhanmondi',
        area: 'Dhanmondi', fullAddress: 'Address',
      },
      paymentMethod: 'sslcommerz',
    },
  })
  orders[0].paymentStatus = 'paid'
  for (const status of [
    'confirmed',
    'processing',
    'shipped',
    'out_for_delivery',
    'delivered',
    'completed',
  ]) {
    await service.transitionOrder(order.id, status, 'admin-1', '')
  }

  assert.equal(orders[0].orderStatus, 'completed')
  assert.equal(orders[0].completionReceiptEmailStatus, 'failed')
  assert.equal(orders[0].completionReceiptEmailError, 'SMTP unavailable')
})

test('customer order access enforces ownership and tracking verifies all details', async () => {
  const address = {
    recipientName: 'Synthetic Buyer',
    phone: '01712345678',
    email: 'guest@example.com',
    division: 'Dhaka',
    district: 'Dhaka',
    upazila: 'Dhanmondi',
    area: 'Dhanmondi',
    fullAddress: 'Synthetic test address',
  }
  const customerHarness = createHarness()
  const customerOrder = await customerHarness.service.createOrder({
    userId: 'customer-1',
    idempotencyKey: 'customer-order-1',
    payload: {
      items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
      address,
      paymentMethod: 'cod',
    },
  })

  await assert.rejects(
    customerHarness.service.getOrder('customer-2', customerOrder.id),
    /Order access denied/,
  )
  assert.equal(
    (await customerHarness.service.getOrder('customer-1', customerOrder.id)).id,
    customerOrder.id,
  )

  const guestHarness = createHarness()
  const guestOrder = await guestHarness.service.createOrder({
    userId: null,
    idempotencyKey: 'guest-order-1',
    payload: {
      items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
      address,
      paymentMethod: 'cod',
    },
  })
  const lookup = {
    orderNumber: guestOrder.orderNumber,
    email: address.email,
    phone: address.phone,
  }
  guestHarness.orders[0].createdAt = new Date('2026-12-17T00:00:00.000Z')
  guestOrder.statusHistory[0].note = 'Private internal note'
  guestOrder.items[0].image.url = 'https://example.com/item.png'
  const tracking = await guestHarness.service.trackOrder({
    ...lookup,
    orderNumber: lookup.orderNumber.toLowerCase(),
    email: lookup.email.toUpperCase(),
    phone: '+8801712345678',
  })
  assert.equal(tracking.orderNumber, guestOrder.orderNumber)
  assert.equal(tracking.customer.name, 'Synthetic Buyer')
  assert.equal(tracking.items[0].imageUrl, 'https://example.com/item.png')
  assert.equal(tracking.estimatedDelivery.from, '2026-12-19T00:00:00.000Z')
  assert.deepEqual(tracking.statusHistory, [
    { status: 'pending', at: guestOrder.statusHistory[0].at.toISOString() },
  ])
  assert.equal('shippingAddress' in tracking, false)
  assert.equal('customerSnapshot' in tracking, false)
  assert.equal('guestAccessTokenHash' in tracking, false)
  assert.equal('note' in tracking.statusHistory[0], false)
  await assert.rejects(
    guestHarness.service.trackOrder({ ...lookup, email: 'wrong@example.com' }),
    /Unable to verify order details/,
  )
  await assert.rejects(
    guestHarness.service.trackOrder({ ...lookup, phone: '01812345678' }),
    /Unable to verify order details/,
  )
  await assert.rejects(
    guestHarness.service.trackOrder({ ...lookup, orderNumber: 'BD-UNKNOWN' }),
    /Unable to verify order details/,
  )
})

test('admin order details populate status-history admin names', async () => {
  const order = { id: 'order-1', statusHistory: [] }
  let populateArguments
  const query = {
    populate(path, fields) {
      populateArguments = { path, fields }
      return Promise.resolve(order)
    },
  }
  const service = createOrderService({
    OrderModel: { findById: () => query },
  })

  assert.equal(await service.getAdminOrder('order-1'), order)
  assert.deepEqual(populateArguments, {
    path: 'statusHistory.actorId',
    fields: 'name',
  })
})

test('order model stores immutable snapshot fields and status history', async () => {
  const order = new Order({
    orderNumber: 'BD-TEST',
    idempotencyKey: 'idem-test',
    items: [
      {
        productName: 'Phone',
        productSlug: 'phone',
        variantId: '507f1f77bcf86cd799439012',
        sku: 'PHONE-1',
        unitPrice: 100,
        quantity: 1,
        lineTotal: 100,
      },
    ],
    shippingAddress: {
      recipientName: 'Test',
      phone: '+8801712345678',
      division: 'Dhaka',
      district: 'Dhaka',
      upazila: 'Dhanmondi',
      area: 'Dhanmondi',
      fullAddress: 'Test address',
    },
    pricing: {
      subtotal: 100,
      deliveryFee: 60,
      discount: 0,
      tax: 0,
      grandTotal: 160,
      currency: 'BDT',
    },
    paymentMethod: 'cod',
  })

  test('order model stores coupon snapshot objects', () => {
    const order = new Order({
      orderNumber: 'BD-COUPON-1',
      idempotencyKey: 'coupon-key',
      items: [{
        productName: 'Phone',
        productSlug: 'phone',
        variantId: 'variant-1',
        sku: 'PHONE-1',
        unitPrice: 100,
        quantity: 1,
        lineTotal: 100,
      }],
      shippingAddress: {
        recipientName: 'Synthetic',
        phone: '+8801712345678',
        division: 'Dhaka',
        district: 'Dhaka',
        upazila: 'Dhanmondi',
        area: 'Dhanmondi',
        fullAddress: 'Synthetic',
      },
      pricing: {
        subtotal: 100,
        deliveryFee: 60,
        discount: 10,
        tax: 0,
        grandTotal: 150,
      },
      couponSnapshot: {
        code: 'SAVE10',
        type: 'percentage',
        value: 10,
        maximumDiscount: 999,
        discount: 10,
      },
      paymentMethod: 'cod',
    })

    assert.equal(order.couponSnapshot.code, 'SAVE10')
    assert.equal(order.couponSnapshot.type, 'percentage')
    assert.equal(order.couponSnapshot.maximumDiscount, 999)
  })
  await order.validate()
  assert.equal(order.orderStatus, 'pending')
  assert.equal(order.paymentStatus, 'pending')
  assert.equal(order.receiptEmailStatus, 'pending')
  assert.equal(order.completionReceiptEmailStatus, 'not_required')
  assert.equal(order.stockReservationStatus, 'reserved')
})

test('user address model enforces maximum ten addresses', async () => {
  const user = new User({
    name: 'Test',
    email: 'test@example.com',
    passwordHash: 'hash',
    role: 'customer',
    status: 'active',
    addresses: Array.from({ length: 11 }, (_, index) => ({
      recipientName: `Recipient ${index}`,
      phone: '01712345678',
      division: 'Dhaka',
      district: 'Dhaka',
      upazila: 'Dhanmondi',
      area: 'Dhanmondi',
      fullAddress: 'Address',
    })),
  })
  await assert.rejects(user.validate(), /at most 10/)
})
