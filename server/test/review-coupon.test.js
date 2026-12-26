import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/test'
process.env.JWT_ACCESS_SECRET = 'test-access-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const [
  { createReviewService },
  { createCouponService },
  { default: Review },
  { createApp },
  { hashCouponIdentity },
  { migrateReviewIndexes },
] = await Promise.all([
  import('../src/services/reviewService.js'),
  import('../src/services/couponService.js'),
  import('../src/models/Review.js'),
  import('../src/app.js'),
  import('../src/utils/couponIdentityHash.js'),
  import('../src/scripts/migrateReviewIndexes.js'),
])

function fakeSession() {
  return {
    async withTransaction(callback) {
      await callback()
    },
    async endSession() {},
  }
}

test('review requires delivered order and product and prevents duplicate', async () => {
  const reviews = []
  const order = {
    id: 'order-1',
    user: 'customer-1',
    orderStatus: 'delivered',
    paymentMethod: 'sslcommerz',
    paymentStatus: 'paid',
    items: [{ product: 'product-1' }],
  }
  const ReviewModel = {
    async findOne() {
      return reviews[0] || null
    },
    async create(payload) {
      const review = { ...payload, id: 'review-1' }
      reviews.push(review)
      return review
    },
  }
  const service = createReviewService({
    ReviewModel,
    OrderModel: {
      async findOne() {
        return order
      },
    },
    ProductModel: {},
  })

  const review = await service.createReview('customer-1', {
    productId: 'product-1',
    orderId: 'order-1',
    rating: 5,
    comment: 'Excellent',
  })
  assert.equal(review.status, 'pending')
  assert.equal(review.verifiedPurchase, true)

  await assert.rejects(
    service.createReview('customer-1', {
      productId: 'product-1',
      orderId: 'order-1',
      rating: 4,
      comment: 'Duplicate',
    }),
    /already exists/,
  )
})

test('review requires the caller-owned delivered order to contain the product', async () => {
  const order = {
    id: 'order-1',
    user: 'customer-1',
    paymentMethod: 'sslcommerz',
    paymentStatus: 'paid',
    orderStatus: 'delivered',
    items: [{ product: 'product-2' }],
  }
  const service = createReviewService({
    OrderModel: {
      async findOne(filter) {
        return filter.user === order.user && filter._id === order.id
          ? order
          : null
      },
    },
    ReviewModel: { async findOne() { return null } },
  })
  await assert.rejects(
    service.createReview('other-customer', { productId: 'product-2', orderId: 'order-1', rating: 5, comment: 'Good' }),
    /delivered/,
  )
  order.orderStatus = 'processing'
  await assert.rejects(
    service.createReview('customer-1', { productId: 'product-2', orderId: 'order-1', rating: 5, comment: 'Good' }),
    /delivered/,
  )
  order.orderStatus = 'delivered'
  await assert.rejects(
    service.createReview('customer-1', { productId: 'product-1', orderId: 'order-1', rating: 5, comment: 'Good' }),
    /not in this delivered order/,
  )
})

test('delivered SSLCommerz and collected COD orders are eligible, including completed orders', async () => {
  const orders = [
    {
      id: 'prepaid-delivered',
      user: 'customer-1',
      orderStatus: 'delivered',
      paymentMethod: 'sslcommerz',
      paymentStatus: 'paid',
      items: [{ product: 'product-1' }],
    },
    {
      id: 'cod-delivered',
      user: 'customer-1',
      orderStatus: 'delivered',
      paymentMethod: 'cod',
      paymentStatus: 'paid',
      cashCollection: { collectedAt: new Date('2026-12-17T00:00:00.000Z') },
      items: [{ product: 'product-1' }],
    },
    {
      id: 'prepaid-completed',
      user: 'customer-1',
      orderStatus: 'completed',
      paymentMethod: 'sslcommerz',
      paymentStatus: 'paid',
      items: [{ product: 'product-1' }],
    },
  ]
  const reviews = []
  const service = createReviewService({
    OrderModel: {
      async findOne({ _id, user }) {
        return orders.find((order) => order.id === _id && order.user === user) || null
      },
    },
    ReviewModel: {
      async findOne({ product, user, order }) {
        return reviews.find((review) =>
          review.product === product &&
          review.user === user &&
          review.order === order,
        ) || null
      },
      async create(payload) {
        reviews.push(payload)
        return payload
      },
    },
  })

  for (const order of orders) {
    const review = await service.createReview('customer-1', {
      productId: 'product-1',
      orderId: order.id,
      rating: 5,
      comment: 'Received as expected',
    })
    assert.equal(review.order, order.id)
    assert.equal(review.verifiedPurchase, true)
  }
})

test('review eligibility blocks unpaid, uncollected COD and non-delivered orders', async () => {
  const order = {
    id: 'order-1',
    user: 'customer-1',
    orderStatus: 'delivered',
    paymentMethod: 'cod',
    paymentStatus: 'paid',
    cashCollection: { collectedAt: new Date() },
    items: [{ product: 'product-1' }],
  }
  const service = createReviewService({
    OrderModel: { async findOne() { return order } },
    ReviewModel: { async findOne() { return null } },
  })
  const payload = {
    productId: 'product-1',
    orderId: 'order-1',
    rating: 5,
    comment: 'Received safely',
  }

  order.orderStatus = 'cancelled'
  await assert.rejects(service.createReview('customer-1', payload), /after your order is delivered/)
  order.orderStatus = 'pending'
  await assert.rejects(service.createReview('customer-1', payload), /after your order is delivered/)
  order.orderStatus = 'delivered'
  order.paymentStatus = 'pending'
  await assert.rejects(service.createReview('customer-1', payload), /payment must be confirmed/)
  order.paymentStatus = 'paid'
  order.cashCollection = undefined
  await assert.rejects(service.createReview('customer-1', payload), /payment must be confirmed/)
})

test('review uniqueness is scoped to product, customer, and order', async () => {
  const orders = ['order-1', 'order-2'].map((id) => ({
    id,
    user: 'customer-1',
    orderStatus: 'delivered',
    paymentMethod: 'sslcommerz',
    paymentStatus: 'paid',
    items: [{ product: 'product-1' }],
  }))
  const reviews = [{
    product: 'product-1',
    user: 'customer-1',
    order: 'older-order',
  }]
  const service = createReviewService({
    OrderModel: {
      async findOne({ _id, user }) {
        return orders.find((order) => order.id === _id && order.user === user) || null
      },
    },
    ReviewModel: {
      async findOne({ product, user, order }) {
        return reviews.find((review) =>
          review.product === product &&
          review.user === user &&
          review.order === order,
        ) || null
      },
      async create(payload) {
        reviews.push(payload)
        return payload
      },
    },
  })
  const payload = { productId: 'product-1', rating: 5, comment: 'Good quality' }

  await service.createReview('customer-1', { ...payload, orderId: 'order-1' })
  await assert.rejects(
    service.createReview('customer-1', { ...payload, orderId: 'order-1' }),
    /in this order/,
  )
  await service.createReview('customer-1', { ...payload, orderId: 'order-2' })
  assert.equal(reviews.length, 3)
})

test('review index migration creates order-scoped uniqueness before removing the legacy index', async () => {
  const operations = []
  const ReviewModel = {
    collection: {
      async indexes() {
        return [
          { name: '_id_', key: { _id: 1 } },
          {
            name: 'product_1_user_1',
            key: { product: 1, user: 1 },
            unique: true,
          },
        ]
      },
      aggregate(pipeline) {
        assert.ok(pipeline.some((stage) => stage.$group))
        return { async toArray() { return [] } }
      },
      async createIndex(keys, options) {
        operations.push(['create', keys, options])
      },
      async dropIndex(name) {
        operations.push(['drop', name])
      },
    },
  }
  const result = await migrateReviewIndexes({ ReviewModel })

  assert.deepEqual(operations, [
    ['create', { product: 1, user: 1, order: 1 }, { unique: true }],
    ['drop', 'product_1_user_1'],
  ])
  assert.deepEqual(result, {
    createdScopedIndex: true,
    droppedLegacyIndexes: 1,
  })
})

test('review model enforces integer ratings from one to five', async () => {
  const review = new Review({
    product: '507f1f77bcf86cd799439011',
    user: '507f1f77bcf86cd799439012',
    order: '507f1f77bcf86cd799439013',
    rating: 6,
    comment: 'Invalid rating',
  })
  await assert.rejects(review.validate(), /rating/)
})

test('review submission is registered at the documented customer API path', async () => {
  const app = createApp({ rateLimitOptions: { windowMs: 60_000, max: 20 } })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/v1/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
    assert.equal(response.status, 401)
  } finally {
    server.close()
    await once(server, 'close')
  }
})

test('public review list excludes moderation notes', async () => {
  let selectValue
  const service = createReviewService({
    ReviewModel: {
      find() {
        return {
          populate() {
            return this
          },
          select(value) {
            selectValue = value
            return this
          },
          sort() {
            return this
          },
          lean: async () => [{ rating: 5, comment: 'Good' }],
        }
      },
    },
  })

  const reviews = await service.listPublicReviews('product-1')
  assert.equal(reviews[0].rating, 5)
  assert.equal(selectValue, 'product user rating title comment verifiedPurchase createdAt')
})

test('moderation recomputes aggregates on status changes but not repeated decisions', async () => {
  let aggregateCalls = 0
  let productUpdates = 0
  const saved = []
  const review = {
    id: 'review-1',
    product: '507f1f77bcf86cd799439011',
    status: 'pending',
    async save() { saved.push({ status: this.status, moderationNote: this.moderationNote }) },
  }
  const service = createReviewService({
    ReviewModel: {
      findById() {
        return {
          session() { return this },
          then(resolve, reject) { return Promise.resolve(review).then(resolve, reject) },
        }
      },
      aggregate() {
        aggregateCalls += 1
        return {
          session() { return this },
          then(resolve, reject) {
            return Promise.resolve([{ count: 1, average: 4, distribution: [0, 0, 0, 1, 0] }]).then(resolve, reject)
          },
        }
      },
    },
    ProductModel: { async updateOne() { productUpdates += 1 } },
    mongoose: {
      Types: { ObjectId: class ObjectId { constructor(value) { this.value = value } } },
      async startSession() { return fakeSession() },
    },
  })

  await service.moderateReview('review-1', 'approved', 'admin-1', 'Approved')
  await service.moderateReview('review-1', 'approved', 'admin-2', 'Confirmed')
  await service.moderateReview('review-1', 'rejected', 'admin-2', 'Policy violation')
  assert.equal(aggregateCalls, 2)
  assert.equal(productUpdates, 2)
  assert.equal(saved.length, 3)
  assert.equal(saved[1].moderationNote, 'Confirmed')
  assert.equal(review.moderatedBy, 'admin-2')
  assert.ok(review.moderatedAt instanceof Date)
})

test('coupon validation enforces expiry, minimum, global and per-user limits', async () => {
  const coupon = {
    id: 'coupon-1',
    code: 'SAVE10',
    status: 'active',
    discountType: 'percentage',
    discountValue: 10,
    maximumDiscount: 100,
    minimumOrderAmount: 500,
    usageLimit: 2,
    usedCount: 0,
    perUserLimit: 1,
    startsAt: null,
    expiresAt: null,
  }
  const redemptions = []
  const service = createCouponService({
    CouponModel: {
      async findOne() {
        return coupon
      },
    },
    CouponRedemptionModel: {
      async countDocuments() {
        return redemptions.length
      },
    },
    now: () => new Date('2026-01-01T00:00:00Z'),
  })

  const result = await service.validateCoupon({
    code: 'save10',
    subtotal: 1000,
    userId: 'customer-1',
  })
  assert.equal(result.code, 'SAVE10')
  assert.equal(result.discount, 100)

  await assert.rejects(
    service.validateCoupon({ code: 'SAVE10', subtotal: 499, userId: 'customer-1' }),
    /below coupon minimum/,
  )
  await assert.rejects(
    service.validateCoupon({ code: 'SAVE10', subtotal: 1000.5, userId: 'customer-1' }),
    /integer BDT/,
  )

  coupon.usedCount = 2
  await assert.rejects(
    service.validateCoupon({
      code: 'SAVE10',
      subtotal: 1000,
      userId: 'customer-1',
    }),
    /usage limit/,
  )
})

test('coupon validation returns specific errors for missing, inactive, upcoming and expired coupons', async () => {
  const currentTime = new Date('2026-01-01T00:00:00Z')
  let coupon = null
  const service = createCouponService({
    CouponModel: {
      async findOne() {
        return coupon
      },
    },
    now: () => currentTime,
  })
  const input = { code: 'SAVE10', subtotal: 1000 }

  await assert.rejects(service.validateCoupon(input), /code is invalid/)
  coupon = {
    code: 'SAVE10',
    status: 'inactive',
  }
  await assert.rejects(service.validateCoupon(input), /not active/)
  coupon.status = 'active'
  coupon.startsAt = new Date('2026-01-02T00:00:00Z')
  await assert.rejects(service.validateCoupon(input), /not active yet/)
  coupon.startsAt = null
  coupon.expiresAt = currentTime
  await assert.rejects(service.validateCoupon(input), /has expired/)
})

test('guest per-user coupon limit requires a valid phone and stores only its hash', async () => {
  const coupon = {
    id: 'coupon-1', code: 'SAVE10', status: 'active', discountType: 'fixed',
    discountValue: 50, minimumOrderAmount: 0, usageLimit: null, usedCount: 0,
    perUserLimit: 1, startsAt: null, expiresAt: null,
  }
  let validationIdentityHash
  const service = createCouponService({
    CouponModel: { async findOne() { return coupon } },
    CouponRedemptionModel: {
      async countDocuments(filter) {
        validationIdentityHash = filter.$or[0].guestIdentityHash
        return 0
      },
    },
  })
  await assert.rejects(service.validateCoupon({ code: 'SAVE10', subtotal: 100 }), /phone number is required/)
  const result = await service.validateCoupon({ code: 'SAVE10', subtotal: 100, guestPhone: '01712345678' })
  assert.equal(result.discount, 50)

  let created
  const redemptionService = createCouponService({
    CouponModel: { async updateOne() { return { modifiedCount: 1 } } },
    CouponRedemptionModel: {
      findOne() { return { session() { return this }, then(resolve) { resolve(null) } } },
      async create(values) { [created] = values; return [created] },
    },
  })
  await redemptionService.redeemCoupon({
    couponId: 'coupon-1', orderId: 'order-guest', guestPhone: '01712345678',
    discountAmount: 50, subtotal: 100, discountType: 'fixed', discountValue: 50,
    maximumDiscount: null, session: {},
  })
  assert.match(created.guestIdentityHash, /^[a-f\d]{64}$/)
  assert.notEqual(created.guestIdentityHash, '01712345678')
  assert.equal(created.identityHash, created.guestIdentityHash)
  assert.equal(validationIdentityHash, created.guestIdentityHash)
})

test('concurrent coupon redemption cannot exceed global or per-user limits', async () => {
  const coupon = { id: 'coupon-1', usedCount: 0, usageLimit: 1, perUserLimit: 1 }
  const redemptions = []
  const service = createCouponService({
    CouponModel: {
      async updateOne(filter, update) {
        assert.ok(filter.$expr)
        if (coupon.usedCount >= coupon.usageLimit) return { modifiedCount: 0 }
        coupon.usedCount = update[0].$set.usedCount.$add[1]
        return { modifiedCount: 1 }
      },
    },
    CouponRedemptionModel: {
      findOne() {
        return { session() { return this }, then(resolve) { resolve(null) } }
      },
      async create(values) {
        const [redemption] = values
        redemptions.push(redemption)
        return [redemption]
      },
    },
  })
  const params = {
    couponId: 'coupon-1', userId: 'customer-1', discountAmount: 10,
    subtotal: 100, discountType: 'fixed', discountValue: 10, maximumDiscount: null,
    session: {},
  }
  const outcomes = await Promise.allSettled([
    service.redeemCoupon({ ...params, orderId: 'order-1' }),
    service.redeemCoupon({ ...params, orderId: 'order-2' }),
  ])
  assert.equal(outcomes.filter((outcome) => outcome.status === 'fulfilled').length, 1)
  assert.equal(outcomes.filter((outcome) => outcome.status === 'rejected').length, 1)
  assert.equal(coupon.usedCount, 1)
})

test('coupon CRUD normalizes codes, ignores protected counters, and validates dates', async () => {
  let saved
  const service = createCouponService({
    CouponModel: {
      async create(payload) { saved = payload; return payload },
    },
  })
  await service.createCoupon({
    code: ' summer_10 ', discountType: 'percentage', discountValue: '10',
    usedCount: 999, perUserUsage: { leaked: 1 },
    startsAt: '2026-01-01T00:00:00Z', expiresAt: '2026-02-01T00:00:00Z',
  })
  assert.equal(saved.code, 'SUMMER_10')
  assert.equal(saved.usedCount, undefined)
  assert.equal(saved.perUserUsage, undefined)
  await assert.rejects(service.createCoupon({
    code: 'BADDATE', discountType: 'fixed', discountValue: 10,
    startsAt: '2026-02-01T00:00:00Z', expiresAt: '2026-01-01T00:00:00Z',
  }), /expiry must be after/)
})

test('coupon redemption is tied to an order and usage is conditional', async () => {
  const redemptions = []
  let usage = 0
  const service = createCouponService({
    CouponModel: {
      async updateOne(_filter, update) {
        usage += update[0].$set.usedCount.$add[1]
        return { modifiedCount: 1 }
      },
    },
    CouponRedemptionModel: {
      findOne() {
        return {
          session() {
            return this
          },
          then(resolve, reject) {
            return Promise.resolve(null).then(resolve, reject)
          },
        }
      },
      async create(values) {
        const record = { ...values[0], id: 'redemption-1' }
        redemptions.push(record)
        return [record]
      },
    },
    mongoose: {
      async startSession() {
        return fakeSession()
      },
    },
  })

  const redemption = await service.redeemCoupon({
    couponId: 'coupon-1',
    orderId: 'order-1',
    userId: 'customer-1',
    discountAmount: 100,
    session: {},
  })
  assert.equal(redemption.order, 'order-1')
  assert.equal(usage, 1)
})

test('coupon release reuses the order transaction and decrements usage once', async () => {
  const redemption = {
    id: 'redemption-1',
    order: 'order-1',
    coupon: 'coupon-1',
    user: 'customer-1',
    status: 'pending',
  }
  let decrements = 0
  let sessionStarts = 0
  const service = createCouponService({
    CouponModel: {
      async updateOne(_filter, _update, options) {
        assert.equal(options.session, transactionSession)
        decrements += 1
        return { modifiedCount: 1 }
      },
    },
    CouponRedemptionModel: {
      find() {
        return {
          session: async () => redemption.status === 'released' ? [] : [redemption],
        }
      },
      async updateOne(_filter, update, options) {
        assert.equal(options.session, transactionSession)
        redemption.status = update.$set.status
        return { modifiedCount: 1 }
      },
    },
    mongoose: {
      async startSession() {
        sessionStarts += 1
        return fakeSession()
      },
    },
  })
  const transactionSession = { transaction: true }

  await service.releaseRedemption('order-1', transactionSession)
  await service.releaseRedemption('order-1', transactionSession)

  assert.equal(redemption.status, 'released')
  assert.equal(decrements, 1)
  assert.equal(sessionStarts, 0)
})

test('coupon release fallback uses the identity hash format used for redemption', async () => {
  const redemption = {
    id: 'legacy-redemption',
    order: 'order-legacy',
    coupon: 'coupon-1',
    user: 'customer-legacy',
    status: 'pending',
  }
  let usageFilter
  const service = createCouponService({
    CouponModel: {
      async updateOne(filter) {
        usageFilter = filter
        return { modifiedCount: 1 }
      },
    },
    CouponRedemptionModel: {
      find() {
        return {
          select() { return this },
          async session() { return [redemption] },
        }
      },
      async updateOne(_filter, update) {
        redemption.status = update.$set.status
        return { modifiedCount: 1 }
      },
    },
    mongoose: {
      async startSession() {
        return fakeSession()
      },
    },
  })

  await service.releaseRedemption('order-legacy')

  const expectedIdentityHash = hashCouponIdentity('user:customer-legacy')
  assert.equal(usageFilter[`perUserUsage.${expectedIdentityHash}`].$gt, 0)
  assert.equal(usageFilter.usedCount.$gt, 0)
  assert.equal(redemption.status, 'released')
})
