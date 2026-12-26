import test from 'node:test'
import assert from 'node:assert/strict'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/test'
process.env.JWT_ACCESS_SECRET = 'test-access-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const [
  { createPaymentService },
  { createSslCommerzProvider },
  { hashToken },
] = await Promise.all([
  import('../src/modules/payments/paymentService.js'),
  import('../src/modules/payments/providers/sslcommerz.provider.js'),
  import('../src/utils/tokenHash.js'),
])

class FakeQuery {
  constructor(result) {
    this.result = result
  }

  session() {
    return this
  }

  then(resolve, reject) {
    return Promise.resolve(this.result).then(resolve, reject)
  }
}

function matches(document, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (key === '_id') return document.id === value || document._id === value
    if (key === 'statusHistory._id') {
      return document.statusHistory.some((entry) =>
        String(entry._id) === String(value),
      )
    }
    if (value && typeof value === 'object' && !(value instanceof Date)) {
      if ('$ne' in value && document[key] === value.$ne) return false
      if ('$in' in value && !value.$in.includes(document[key])) return false
      if ('$gt' in value && !(document[key] > value.$gt)) return false
      return true
    }
    return document[key] === value
  })
}

function createHarness() {
  const orders = [
    {
      id: 'order-1',
      _id: 'order-1',
      user: 'customer-1',
      paymentMethod: 'sslcommerz',
      paymentStatus: 'pending',
      orderStatus: 'pending',
      stockReservationStatus: 'reserved',
      reservationExpiresAt: new Date('2026-01-01T00:30:00Z'),
      pricing: {
        grandTotal: 160,
        currency: 'BDT',
      },
      customerSnapshot: {
        name: 'Customer',
        email: 'customer@example.com',
        phone: '+8801712345678',
      },
      shippingAddress: {
        recipientName: 'Customer',
        phone: '+8801712345678',
        fullAddress: 'Dhaka',
        district: 'Dhaka',
        postalCode: '1000',
      },
      items: [{ productName: 'Phone', quantity: 2 }],
      statusHistory: [],
    },
  ]
  const payments = []
  const statusEmails = []
  let providerCalls = 0
  let orderUpdateCount = 0
  let redemptionApplications = 0
  const orderSelections = []

  const PaymentModel = {
    findOne(filter) {
      const result = payments.find((payment) => matches(payment, filter))
      return new FakeQuery(result || null)
    },
    findById(id) {
      const result = payments.find((payment) => payment.id === id)
      return new FakeQuery(result || null)
    },
    async countDocuments(filter) {
      return payments.filter((payment) =>
        matches(payment, filter),
      ).length
    },
    async create(payload) {
      const values = Array.isArray(payload) ? payload : [payload]
      const created = values.map((value, index) => {
        const payment = {
          ...value,
          id: `payment-${payments.length + index + 1}`,
          _id: `payment-${payments.length + index + 1}`,
          gatewayResponse: value.gatewayResponse || null,
        }
        payments.push(payment)
        return payment
      })
      return Array.isArray(payload) ? created : created[0]
    },
    async updateOne(filter, update) {
      const payment = payments.find((entry) => matches(entry, filter))
      if (!payment) return { modifiedCount: 0 }
      Object.assign(payment, update.$set || {})
      return { modifiedCount: 1 }
    },
    async findOneAndUpdate(filter, update) {
      const payment = payments.find((entry) => matches(entry, filter))
      if (!payment) return null
      Object.assign(payment, update.$set || {})
      return payment
    },
  }

  const OrderModel = {
    findById(id) {
      const result = orders.find((order) => order.id === id)
      const query = new FakeQuery(result || null)
      query.select = (projection) => {
        orderSelections.push(projection)
        return query
      }
      return query
    },
    async findOneAndUpdate(filter, update) {
      const order = orders.find((entry) => matches(entry, filter))
      if (!order) return null
      orderUpdateCount += 1
      Object.assign(order, update.$set || {})
      if (update.$push?.statusHistory) {
        order.statusHistory.push(update.$push.statusHistory)
      }
      for (const [path, value] of Object.entries(update.$set || {})) {
        if (!path.startsWith('statusHistory.$.')) continue
        const entry = order.statusHistory.find((item) =>
          String(item._id) === String(filter['statusHistory._id']),
        )
        if (entry) entry[path.slice('statusHistory.$.'.length)] = value
      }
      return order
    },
    async updateOne(filter, update) {
      const order = orders.find((entry) => matches(entry, filter))
      if (!order) return { modifiedCount: 0 }
      Object.assign(order, update.$set || {})
      if (update.$push?.statusHistory) {
        order.statusHistory.push(update.$push.statusHistory)
      }
      for (const [path, value] of Object.entries(update.$set || {})) {
        if (!path.startsWith('statusHistory.$.')) continue
        const entry = order.statusHistory.find((item) =>
          String(item._id) === String(filter['statusHistory._id']),
        )
        if (entry) entry[path.slice('statusHistory.$.'.length)] = value
      }
      return { modifiedCount: 1 }
    },
  }

  const provider = {
    async initiate() {
      providerCalls += 1
      return {
        redirectUrl: 'https://gateway.example/pay',
        sessionKey: 'session-key',
        metadata: {
          status: 'SUCCESS',
          redirectUrl: 'https://gateway.example/pay',
        },
      }
    },
    async verifyCallback() {
      return {
        verified: true,
        verificationStatus: 'verified',
        metadata: {
          status: 'VALID',
          tran_id: 'transaction',
          amount: 160,
          currency_type: 'BDT',
        },
      }
    },
  }

  const mongoose = {
    async startSession() {
      return {
        async withTransaction(callback) {
          await callback()
        },
        async endSession() {},
      }
    },
  }

  const service = createPaymentService({
    PaymentModel,
    OrderModel,
    provider,
    mongoose,
    applyRedemption: async () => {
      redemptionApplications += 1
    },
    sendOrderStatusEmail: async (message) => {
      statusEmails.push(message)
    },
    now: () => new Date('2026-01-01T00:00:00Z'),
  })

  return {
    service,
    orders,
    payments,
    statusEmails,
    orderSelections,
    provider,
    getProviderCalls: () => providerCalls,
    getOrderUpdateCount: () => orderUpdateCount,
    getRedemptionApplications: () => redemptionApplications,
  }
}

test('SSLCommerz provider uses official initiation and validation endpoints', async () => {
  const calls = []
  const provider = createSslCommerzProvider({
    env: {
      sslCommerz: {
        sandbox: true,
        storeId: 'store',
        storePassword: 'password',
        successUrl: 'https://merchant.example/success',
        failUrl: 'https://merchant.example/fail',
        cancelUrl: 'https://merchant.example/cancel',
        ipnUrl: 'https://merchant.example/ipn',
      },
    },
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options })
      if (String(url).includes('gwprocess')) {
        const params = new URLSearchParams(options.body)
        assert.equal(params.get('num_of_item'), '2')
        assert.equal(params.get('product_profile'), 'physical-goods')
        return {
          ok: true,
          async json() {
            return {
              status: 'SUCCESS',
              GatewayPageURL: 'https://gateway.example/pay',
              sessionkey: 'session',
            }
          },
        }
      }
      return {
        ok: true,
        async json() {
          return {
            status: 'VALID',
            tran_id: 'transaction',
            val_id: 'validation-id',
            amount: 160,
            currency_type: 'BDT',
          }
        },
      }
    },
  })

  const initiated = await provider.initiate({
    order: {
      shippingAddress: {
        fullAddress: 'Dhaka',
        district: 'Dhaka',
        postalCode: '1000',
      },
      items: [{ productName: 'Phone', quantity: 2 }],
    },
    attempt: {
      amount: 160,
      currency: 'BDT',
      transactionId: 'transaction',
    },
    customer: {
      name: 'Customer',
      email: 'customer@example.com',
      phone: '+8801712345678',
    },
  })
  assert.equal(initiated.redirectUrl, 'https://gateway.example/pay')
  assert.match(calls[0].url, /sandbox\.sslcommerz\.com\/gwprocess\/v4\/api\.php/)

  const verified = await provider.verifyCallback({
    payload: {
      val_id: 'validation-id',
      tran_id: 'transaction',
      status: 'VALID',
      amount: '160',
      currency: 'BDT',
    },
    expected: {
      transactionId: 'transaction',
      amount: 160,
      currency: 'BDT',
    },
  })
  assert.equal(verified.verified, true)
  assert.match(calls[1].url, /validationserverAPI\.php/)

  const mismatchedValidation = await provider.verifyCallback({
    payload: {
      val_id: 'different-validation-id',
      tran_id: 'transaction',
      status: 'VALID',
      amount: '160',
      currency: 'BDT',
    },
    expected: {
      transactionId: 'transaction',
      amount: 160,
      currency: 'BDT',
    },
  })
  assert.equal(mismatchedValidation.verified, false)
})

test('initiation creates an attempt and repeated idempotency returns it', async () => {
  const harness = createHarness()
  const first = await harness.service.initiate({
    orderId: 'order-1',
    gateway: 'sslcommerz',
    idempotencyKey: 'idem-1',
    user: { id: 'customer-1', role: 'customer' },
  })
  const second = await harness.service.initiate({
    orderId: 'order-1',
    gateway: 'sslcommerz',
    idempotencyKey: 'idem-1',
    user: { id: 'customer-1', role: 'customer' },
  })

  assert.equal(first.attemptId, second.attemptId)
  assert.equal(harness.payments.length, 1)
  assert.equal(harness.getProviderCalls(), 1)
})

test('payment status denies another customer and permits the order owner', async () => {
  const harness = createHarness()
  const attempt = await harness.service.initiate({
    orderId: 'order-1',
    gateway: 'sslcommerz',
    idempotencyKey: 'idem-owner-check',
    user: { id: 'customer-1', role: 'customer' },
  })

  await assert.rejects(
    harness.service.getStatus({
      paymentId: attempt.attemptId,
      user: { id: 'customer-2', role: 'customer' },
    }),
    /Payment access denied/,
  )
  await assert.rejects(
    harness.service.getStatus({ paymentId: attempt.attemptId }),
    /Payment access denied/,
  )
  assert.equal(
    (await harness.service.getStatus({
      paymentId: attempt.attemptId,
      user: { id: 'customer-1', role: 'customer' },
    })).attemptId,
    attempt.attemptId,
  )
})

test('SSLCommerz initiation rejects missing email before creating an attempt', async () => {
  const harness = createHarness()
  harness.orders[0].customerSnapshot.email = ''
  await assert.rejects(
    harness.service.initiate({
      orderId: 'order-1',
      gateway: 'sslcommerz',
      idempotencyKey: 'idem-no-email',
      user: { id: 'customer-1', role: 'customer' },
    }),
    /valid customer email is required/,
  )
  assert.equal(harness.payments.length, 0)
})

test('guest payment access explicitly selects the private order token hash', async () => {
  const harness = createHarness()
  const token = 'a'.repeat(64)
  harness.orders[0].user = null
  harness.orders[0].guestAccessTokenHash = hashToken(token)
  const attempt = await harness.service.initiate({
    orderId: 'order-1',
    gateway: 'sslcommerz',
    idempotencyKey: 'idem-guest-payment',
    guestAccessToken: token,
  })
  assert.equal(attempt.gateway, 'sslcommerz')
  assert.ok(harness.orderSelections.includes('+guestAccessTokenHash'))
})

test('success callback is idempotent and repeated IPN does not repeat order side effects', async () => {
  const harness = createHarness()
  const attempt = await harness.service.initiate({
    orderId: 'order-1',
    gateway: 'sslcommerz',
    idempotencyKey: 'idem-success',
    user: { id: 'customer-1', role: 'customer' },
  })
  const payload = {
    tran_id: attempt.transactionId,
    status: 'VALID',
    amount: '160',
    currency: 'BDT',
    val_id: 'val-id',
  }

  await harness.service.processCallback({
    callbackType: 'success',
    payload,
  })
  await harness.service.processCallback({
    callbackType: 'success',
    payload,
  })

  assert.equal(harness.orders[0].paymentStatus, 'paid')
  assert.equal(harness.payments[0].status, 'paid')
  assert.equal(harness.getOrderUpdateCount(), 1)
  assert.equal(harness.getRedemptionApplications(), 1)
})

test('amount mismatch, unknown transaction and provider downtime are safe', async () => {
  const harness = createHarness()
  const attempt = await harness.service.initiate({
    orderId: 'order-1',
    gateway: 'sslcommerz',
    idempotencyKey: 'idem-mismatch',
    user: { id: 'customer-1', role: 'customer' },
  })

  await assert.rejects(
    harness.service.processCallback({
      callbackType: 'success',
      payload: {
        tran_id: attempt.transactionId,
        status: 'VALID',
        amount: '161',
        currency: 'BDT',
        val_id: 'val-id',
      },
    }),
    /validation mismatch/,
  )
  await assert.rejects(
    harness.service.processCallback({
      callbackType: 'success',
      payload: {
        tran_id: attempt.transactionId,
        status: 'VALID',
        amount: '160',
        currency: 'USD',
        val_id: 'val-id',
      },
    }),
    /validation mismatch/,
  )
  await assert.rejects(
    harness.service.processCallback({
      callbackType: 'success',
      payload: {
        tran_id: 'unknown',
        status: 'VALID',
        amount: '160',
        currency: 'BDT',
        val_id: 'val-id',
      },
    }),
    /attempt not found/,
  )

  const failing = createHarness()
  failing.provider.initiate = async () => {
    throw new Error('provider down')
  }
  await assert.rejects(
    failing.service.initiate({
      orderId: 'order-1',
      gateway: 'sslcommerz',
      idempotencyKey: 'idem-down',
      user: { id: 'customer-1', role: 'customer' },
    }),
    /provider unavailable/,
  )
  assert.equal(failing.payments[0].status, 'failed')
})

test('fail and cancel callbacks never mark the order paid', async () => {
  const harness = createHarness()
  const failed = await harness.service.initiate({
    orderId: 'order-1',
    gateway: 'sslcommerz',
    idempotencyKey: 'idem-fail-callback',
    user: { id: 'customer-1', role: 'customer' },
  })
  const cancelled = await harness.service.initiate({
    orderId: 'order-1',
    gateway: 'sslcommerz',
    idempotencyKey: 'idem-cancel-callback',
    user: { id: 'customer-1', role: 'customer' },
  })

  await harness.service.processCallback({
    callbackType: 'fail',
    payload: {
      tran_id: failed.transactionId,
      status: 'FAILED',
      amount: '160',
      currency: 'BDT',
    },
  })
  await harness.service.processCallback({
    callbackType: 'cancel',
    payload: {
      tran_id: cancelled.transactionId,
      status: 'CANCELLED',
      amount: '160',
      currency: 'BDT',
    },
  })

  assert.equal(harness.payments[0].status, 'failed')
  assert.equal(harness.payments[1].status, 'cancelled')
  assert.equal(harness.orders[0].paymentStatus, 'pending')
})

test('retry creates a new attempt and two paid attempts conflict for reconciliation', async () => {
  const harness = createHarness()
  const first = await harness.service.initiate({
    orderId: 'order-1',
    gateway: 'sslcommerz',
    idempotencyKey: 'idem-first',
    user: { id: 'customer-1', role: 'customer' },
  })
  const second = await harness.service.initiate({
    orderId: 'order-1',
    gateway: 'sslcommerz',
    idempotencyKey: 'idem-second',
    user: { id: 'customer-1', role: 'customer' },
  })

  harness.payments[0].status = 'failed'
  const retry = await harness.service.retry({
    paymentId: first.attemptId,
    idempotencyKey: 'idem-retry',
    user: { id: 'customer-1', role: 'customer' },
  })
  assert.equal(harness.payments.length, 3)
  assert.equal(retry.attemptId, harness.payments[2].id)

  await harness.service.processCallback({
    callbackType: 'success',
    payload: {
      tran_id: first.transactionId,
      status: 'VALID',
      amount: '160',
      currency: 'BDT',
      val_id: 'val-id',
    },
  })
  await harness.service.processCallback({
    callbackType: 'success',
    payload: {
      tran_id: second.transactionId,
      status: 'VALID',
      amount: '160',
      currency: 'BDT',
      val_id: 'val-id',
    },
  })

  assert.equal(harness.payments[1].reconciliationStatus, 'manual_review')
  assert.equal(harness.getRedemptionApplications(), 1)
})

test('retry rejects an attempt that is still pending', async () => {
  const harness = createHarness()
  const attempt = await harness.service.initiate({
    orderId: 'order-1',
    gateway: 'sslcommerz',
    idempotencyKey: 'idem-pending-retry',
    user: { id: 'customer-1', role: 'customer' },
  })

  await assert.rejects(
    harness.service.retry({
      paymentId: attempt.attemptId,
      idempotencyKey: 'idem-retry-pending',
      user: { id: 'customer-1', role: 'customer' },
    }),
    /Only failed or cancelled payments can be retried/,
  )
})

test('repeated success notification for a paid attempt is fully idempotent', async () => {
  const harness = createHarness()
  const attempt = await harness.service.initiate({
    orderId: 'order-1',
    gateway: 'sslcommerz',
    idempotencyKey: 'idem-repeated-paid-callback',
    user: { id: 'customer-1', role: 'customer' },
  })
  const payload = {
    tran_id: attempt.transactionId,
    status: 'VALID',
    amount: '160',
    currency: 'BDT',
    val_id: 'val-id',
  }

  await harness.service.processCallback({ callbackType: 'success', payload })
  await harness.service.processCallback({ callbackType: 'success', payload })

  assert.equal(harness.orders[0].paymentStatus, 'paid')
  assert.equal(harness.getOrderUpdateCount(), 1)
  assert.equal(harness.getRedemptionApplications(), 1)
  assert.equal(harness.payments[0].reconciliationStatus, 'none')
})

test('late verified success after cancellation remains paid and requires refund review', async () => {
  const harness = createHarness()
  const attempt = await harness.service.initiate({
    orderId: 'order-1',
    gateway: 'sslcommerz',
    idempotencyKey: 'idem-late-success',
    user: { id: 'customer-1', role: 'customer' },
  })
  harness.orders[0].orderStatus = 'cancelled'
  harness.orders[0].stockReservationStatus = 'released'

  const result = await harness.service.processCallback({
    callbackType: 'success',
    payload: {
      tran_id: attempt.transactionId,
      status: 'VALID',
      amount: '160',
      currency: 'BDT',
      val_id: 'val-id',
    },
  })

  assert.equal(result.status, 'paid')
  assert.equal(harness.payments[0].reconciliationStatus, 'manual_review')
  assert.match(harness.payments[0].reconciliationNote, /refund requires review/)
  assert.equal(harness.orders[0].paymentStatus, 'paid')
  assert.equal(harness.orders[0].orderStatus, 'cancelled')
  assert.equal(harness.getRedemptionApplications(), 0)
})

test('COD collection creates a paid audit record', async () => {
  const harness = createHarness()
  harness.orders[0].paymentMethod = 'cod'
  harness.orders[0].orderStatus = 'out_for_delivery'
  harness.orders[0].stockReservationStatus = 'committed'
  const attempt = await harness.service.confirmCod({
    orderId: 'order-1',
    actorId: 'admin-1',
    note: 'Cash received',
  })

  assert.equal(attempt.gateway, 'cod')
  assert.equal(harness.orders[0].paymentStatus, 'paid')
  assert.equal(harness.orders[0].orderStatus, 'delivered')
  assert.equal(harness.orders[0].cashCollection.collectedBy, 'admin-1')
  assert.equal(harness.payments[0].status, 'paid')
  assert.equal(harness.getRedemptionApplications(), 1)
  assert.equal(harness.orders[0].statusHistory.at(-1).previousStatus, 'out_for_delivery')
  assert.equal(harness.orders[0].statusHistory.at(-1).notificationStatus, 'sent')
  assert.equal(harness.statusEmails.length, 1)
  await assert.rejects(
    harness.service.confirmCod({ orderId: 'order-1', actorId: 'admin-1' }),
    /already been collected/,
  )
})

test('COD payment cannot be collected before delivery reaches the destination stage', async () => {
  const harness = createHarness()
  harness.orders[0].paymentMethod = 'cod'

  await assert.rejects(
    harness.service.confirmCod({ orderId: 'order-1', actorId: 'admin-1' }),
    /only be collected when the order is delivered/,
  )

  assert.equal(harness.orders[0].paymentStatus, 'pending')
  assert.equal(harness.orders[0].orderStatus, 'pending')
  assert.equal(harness.payments.length, 0)
})
