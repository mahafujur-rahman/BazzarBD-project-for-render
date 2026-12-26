import test from 'node:test'
import assert from 'node:assert/strict'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/test'
process.env.JWT_ACCESS_SECRET = 'test-access-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const [
  { createEmailService },
  { createOrderReceiptPdf },
] = await Promise.all([
  import('../src/services/emailService.js'),
  import('../src/services/orderReceiptPdfService.js'),
])

const order = {
  orderNumber: 'BD-12345',
  createdAt: new Date('2026-12-15T12:00:00.000Z'),
  customerSnapshot: {
    name: 'Buyer <script>',
    email: 'buyer@example.test',
  },
  shippingAddress: {
    recipientName: 'Buyer <script>',
    phone: '+8801712345678',
    area: 'Dhanmondi',
    upazila: 'Dhanmondi',
    district: 'Dhaka',
    division: 'Dhaka',
    fullAddress: 'Bangla Road 12',
  },
  items: [
    {
      productName: 'Bangla Shirt',
      sku: 'SHIRT-1',
      unitPrice: 500,
      quantity: 2,
      lineTotal: 1000,
    },
  ],
  pricing: {
    subtotal: 1000,
    deliveryFee: 60,
    discount: 100,
    tax: 0,
    grandTotal: 960,
  },
  paymentMethod: 'cod',
  paymentStatus: 'pending',
}

function createTestService(configOverrides = {}, response = { ok: true, status: 201 }) {
  const requests = []
  const service = createEmailService({
    nodeEnv: 'test',
    clientUrl: 'http://localhost:5173',
    emailVerificationMinutes: 2,
    resend: {
      apiKey: 'test-resend-api-key',
      from: 'BazaarBD Test <sender@example.test>',
    },
    ...configOverrides,
  }, async (url, options) => {
    requests.push({ url, options, message: JSON.parse(options.body) })
    return response
  })

  return { service, requests }
}

test('verification email uses Resend HTTPS API and sends an expiring one-time code', async () => {
  const { service, requests } = createTestService()

  await service.sendVerificationEmail({
    to: 'buyer@example.test',
    name: 'Buyer <script>',
    code: '012345',
  })

  const { url, options, message } = requests[0]
  assert.equal(url, 'https://api.resend.com/emails')
  assert.equal(options.method, 'POST')
  assert.equal(options.headers.authorization, 'Bearer test-resend-api-key')
  assert.equal(message.from, 'BazaarBD Test <sender@example.test>')
  assert.deepEqual(message.to, ['buyer@example.test'])
  assert.equal(message.subject, 'Your BazaarBD verification code')
  assert.match(message.text, /012345/)
  assert.match(message.text, /expires in 2 minutes/)
  assert.match(message.html, /can only be used once/)
  assert.match(message.html, /<!doctype html>/i)
  assert.equal(message.html.includes('<script>'), false)
})

test('password reset email is branded, expires in two minutes, and warns against sharing', async () => {
  const { service, requests } = createTestService()

  await service.sendPasswordResetOtpEmail({
    to: 'buyer@example.test',
    name: 'Buyer <script>',
    code: '012345',
  })

  const message = requests[0].message
  assert.equal(message.subject, 'Your BazaarBD password reset code')
  assert.match(message.text, /expires in 2 minutes/)
  assert.match(message.text, /do not share/i)
  assert.match(message.html, /012345/)
  assert.match(message.html, /Buyer &lt;script&gt;/)
  assert.equal(message.html.includes('<script>'), false)
})

test('order receipt PDF renders a valid PDF with Bengali content', async () => {
  const pdf = await createOrderReceiptPdf(order)
  assert.ok(Buffer.isBuffer(pdf))
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-')
  assert.ok(pdf.length > 1000)

  const completedPdf = await createOrderReceiptPdf({
    ...order,
    orderStatus: 'completed',
    completedAt: new Date('2026-12-17T00:00:00.000Z'),
  })
  assert.equal(completedPdf.subarray(0, 5).toString(), '%PDF-')
  assert.ok(completedPdf.length > 1000)
})

test('order confirmation sends its PDF as a base64 Resend attachment and marks pending payment', async () => {
  const { service, requests } = createTestService({
    emailVerificationMinutes: 1440,
  })
  const receiptPdf = Buffer.from('%PDF-test')

  await service.sendOrderReceiptEmail({
    to: order.customerSnapshot.email,
    order,
    receiptPdf,
  })

  const message = requests[0].message
  assert.deepEqual(message.to, ['buyer@example.test'])
  assert.equal(message.attachments[0].content, receiptPdf.toString('base64'))
  assert.equal(message.attachments[0].filename, 'BazaarBD-BD-12345-receipt.pdf')
  assert.equal(message.attachments[0].content_type, 'application/pdf')
  assert.match(message.html, /payment is still pending/i)
  assert.match(message.html, /Buyer &lt;script&gt;/)
  assert.equal(message.html.includes('<script>'), false)
})

test('completed order email attaches receipt and confirms COD collection', async () => {
  const { service, requests } = createTestService()

  await service.sendOrderCompletionReceiptEmail({
    to: order.customerSnapshot.email,
    order: {
      ...order,
      orderStatus: 'completed',
      completedAt: new Date('2026-12-17T00:00:00.000Z'),
      paymentStatus: 'paid',
    },
    receiptPdf: Buffer.from('%PDF-completed'),
  })

  const message = requests[0].message
  assert.match(message.subject, /order BD-12345 completed/i)
  assert.match(message.text, /cash on delivery payment has been collected and confirmed/i)
  assert.match(message.html, /Buyer &lt;script&gt;/)
  assert.match(message.html, /Order receipt/)
  assert.match(message.attachments[0].filename, /completion-receipt\.pdf$/)
  assert.equal(
    Buffer.from(message.attachments[0].content, 'base64').toString(),
    '%PDF-completed',
  )
})

test('order status email escapes notes and includes tracking link and COD confirmation', async () => {
  const { service, requests } = createTestService({
    clientUrl: 'https://shop.example.test',
  })

  await service.sendOrderStatusEmail({
    to: order.customerSnapshot.email,
    order: { ...order, _id: 'order-123', user: 'user-123' },
    historyEntry: {
      status: 'delivered',
      note: '<script>Cash received</script>',
      at: new Date('2026-12-17T00:00:00.000Z'),
    },
  })

  const message = requests[0].message
  assert.equal(
    message.subject,
    'BazaarBD order BD-12345: Handover and payment completed',
  )
  assert.match(message.text, /cash payment has been collected and confirmed/i)
  assert.match(message.text, /https:\/\/shop\.example\.test\/orders\/order-123/)
  assert.match(message.html, /&lt;script&gt;Cash received&lt;\/script&gt;/)
  assert.equal(message.html.includes('<script>'), false)
  assert.match(message.html, /Track your order/)
})

test('Resend API errors include safe provider diagnostics without exposing email addresses', async () => {
  const { service } = createTestService({}, {
    ok: false,
    status: 401,
    json: async () => ({
      name: 'validation_error',
      message: 'Could not send to private@example.test; check access.',
    }),
  })

  await assert.rejects(
    service.sendVerificationEmail({
      to: 'buyer@example.test',
      name: 'Buyer',
      code: '012345',
    }),
    (error) => {
      assert.match(error.message, /Resend email API request failed \(401\)/)
      assert.match(error.message, /validation_error/)
      assert.match(error.message, /\[email\]/)
      assert.equal(error.message.includes('private@example.test'), false)
      return true
    },
  )
})
