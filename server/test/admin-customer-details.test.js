import test from 'node:test'
import assert from 'node:assert/strict'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/test'
process.env.JWT_ACCESS_SECRET = 'test-access-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const [
  { getCustomer },
  { default: User },
  { default: Order },
] = await Promise.all([
  import('../src/services/adminService.js'),
  import('../src/models/User.js'),
  import('../src/models/Order.js'),
])

test('admin customer details include safe profile fields, saved addresses, and complete order history', async () => {
  const originalFindById = User.findById
  const originalOrderFind = Order.find
  const customer = {
    _id: 'customer-1',
    name: 'Buyer',
    email: 'buyer@example.com',
    phone: '+8801712345678',
    role: 'customer',
    status: 'active',
    avatar: 'https://cdn.example.test/buyer.png',
    addresses: [{ label: 'Home', fullAddress: 'Dhaka' }],
    emailVerified: true,
    phoneVerified: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-02-01T00:00:00.000Z'),
    lastLoginAt: new Date('2026-02-02T00:00:00.000Z'),
  }
  const order = { orderNumber: 'BD-100', items: [{ productName: 'Book' }] }
  let customerSelection
  let orderSelection
  let populateArguments

  User.findById = (id) => {
    assert.equal(id, 'customer-1')
    return {
      select(fields) {
        customerSelection = fields
        return this
      },
      async lean() {
        return customer
      },
    }
  }
  Order.find = (filter) => {
    assert.deepEqual(filter, { user: 'customer-1' })
    return {
      sort(fields) {
        assert.deepEqual(fields, { createdAt: -1 })
        return this
      },
      populate(...args) {
        populateArguments = args
        return this
      },
      select(fields) {
        orderSelection = fields
        return this
      },
      async lean() {
        return [order]
      },
    }
  }

  try {
    const result = await getCustomer('customer-1')

    assert.equal(result.customer, customer)
    assert.deepEqual(result.orders, [order])
    for (const field of ['avatar', 'addresses', 'phoneVerified', 'updatedAt', 'lastLoginAt']) {
      assert.match(customerSelection, new RegExp(`\\b${field}\\b`))
    }
    assert.doesNotMatch(customerSelection, /passwordHash/)
    for (const field of ['paymentMethod', 'shippingAddress', 'items.productName', 'statusHistory.note', 'tracking.trackingNumber']) {
      assert.ok(orderSelection.includes(field), `missing order detail projection: ${field}`)
    }
    assert.deepEqual(populateArguments, ['statusHistory.actorId', 'name'])
  } finally {
    User.findById = originalFindById
    Order.find = originalOrderFind
  }
})
