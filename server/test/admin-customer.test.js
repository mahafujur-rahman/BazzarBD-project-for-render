import test from 'node:test'
import assert from 'node:assert/strict'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/test'
process.env.JWT_ACCESS_SECRET = 'test-access-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const { createAdminCustomerService } = await import(
  '../src/services/adminCustomerService.js'
)

function createHarness() {
  const customers = []
  const createdPasswordResetTokens = []
  const deletedPasswordResetTokens = []
  const deletedVerificationTokens = []
  const revokedSessions = []
  let sequence = 1
  const service = createAdminCustomerService({
    UserModel: {
      async findOne(filter) {
        return customers.find((customer) => {
          if (filter._id && filter._id.$ne) {
            return customer.email === filter.$or?.[0]?.email ||
              customer.phone === filter.$or?.[1]?.phone
          }
          return customer._id === filter._id &&
            (!filter.role || customer.role === filter.role) &&
            (!filter.deletedAt || customer.deletedAt === filter.deletedAt)
        }) || null
      },
      async create(values) {
        const customer = {
          ...values,
          id: `customer-${sequence}`,
          _id: `customer-${sequence}`,
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          async save() {},
        }
        sequence += 1
        customers.push(customer)
        return customer
      },
      async deleteOne(filter) {
        const index = customers.findIndex((customer) => customer._id === filter._id && customer.role === filter.role)
        if (index < 0) return { deletedCount: 0 }
        customers.splice(index, 1)
        return { deletedCount: 1 }
      },
    },
    PasswordResetTokenModel: {
      async deleteMany(filter) {
        deletedPasswordResetTokens.push(filter)
      },
      async create(token) {
        createdPasswordResetTokens.push(token)
      },
    },
    EmailVerificationTokenModel: {
      async deleteMany(filter) {
        deletedVerificationTokens.push(filter)
      },
    },
    RefreshSessionModel: {
      async updateMany(filter, update) {
        revokedSessions.push({ filter, update })
      },
    },
    hashPassword: async (value) => `hashed:${value}`,
    hashToken: (value) => `hash:${value}`,
    now: () => new Date('2026-01-01T00:00:00.000Z'),
  })

  return {
    service,
    customers,
    createdPasswordResetTokens,
    deletedPasswordResetTokens,
    deletedVerificationTokens,
    revokedSessions,
  }
}

test('admin creates a customer without issuing a legacy recovery code', async () => {
  const harness = createHarness()
  const result = await harness.service.createCustomer({
    name: 'Test Customer',
    email: 'TEST@example.com',
  })

  assert.equal(result.customer.email, 'test@example.com')
  assert.equal(result.customer.status, 'active')
  assert.equal(result.customer.emailVerified, false)
  assert.equal(result.recoveryCode, undefined)
  assert.equal(harness.createdPasswordResetTokens.length, 0)
  assert.equal(Object.hasOwn(result.customer, 'passwordHash'), false)
})

test('admin updates customer email as unverified and deletes associated auth tokens', async () => {
  const harness = createHarness()
  const { customer } = await harness.service.createCustomer({
    name: 'Test Customer',
    email: 'test@example.com',
  })
  const updated = await harness.service.updateCustomer(customer._id, {
    email: 'new@example.com',
  })
  assert.equal(updated.email, 'new@example.com')
  assert.equal(updated.emailVerified, false)

  await harness.service.deleteCustomer(customer._id)
  assert.equal(harness.customers.length, 0)
  assert.deepEqual(harness.deletedPasswordResetTokens.at(-1), {
    user: customer._id,
  })
  assert.deepEqual(harness.deletedVerificationTokens.at(-1), { user: customer._id })
  assert.deepEqual(harness.revokedSessions.at(-1).filter, {
    user: customer._id,
    revokedAt: null,
  })
})
