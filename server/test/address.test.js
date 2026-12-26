import test from 'node:test'
import assert from 'node:assert/strict'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/test'
process.env.JWT_ACCESS_SECRET = 'test-access-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const [{ createAddressService }, { default: User }] = await Promise.all([
  import('../src/services/addressService.js'),
  import('../src/models/User.js'),
])

function address(payload = {}) {
  return {
    label: 'Home',
    recipientName: 'Synthetic Buyer',
    phone: '01712345678',
    division: 'Dhaka',
    district: 'Dhaka',
    upazila: 'Dhanmondi',
    area: 'Dhanmondi',
    postalCode: '1209',
    fullAddress: 'Test Road',
    deliveryInstructions: 'Call on arrival',
    isDefault: false,
    ...payload,
  }
}

function userFixture() {
  const user = new User({
    name: 'Synthetic Buyer',
    email: 'buyer@example.test',
    passwordHash: 'test-hash',
    role: 'customer',
  })
  user.save = async () => user
  return user
}

test('address CRUD normalizes phone and preserves all delivery fields', async () => {
  const user = userFixture()
  const service = createAddressService({
    UserModel: { findById: async (id) => id === 'customer-1' ? user : null },
  })
  let addresses = await service.addAddress('customer-1', address({ isDefault: true }))
  assert.equal(addresses[0].phone, '+8801712345678')
  assert.equal(addresses[0].label, 'Home')
  assert.equal(addresses[0].postalCode, '1209')
  assert.equal(addresses[0].deliveryInstructions, 'Call on arrival')

  addresses = await service.addAddress('customer-1', address({ label: 'Office' }))
  assert.equal(addresses.length, 2)
  assert.equal(addresses[0].isDefault, true)
  const secondId = addresses[1]._id.toString()
  addresses = await service.updateAddress('customer-1', secondId, {
    phone: '+8801812345678',
    isDefault: true,
  })
  assert.equal(addresses[0].isDefault, false)
  assert.equal(addresses[1].phone, '+8801812345678')
  assert.equal(addresses[1].isDefault, true)
  assert.equal((await service.deleteAddress('customer-1', secondId)).length, 1)
  await assert.rejects(service.listAddresses('another-customer'), /User not found/)
})

test('address CRUD enforces the maximum of ten saved addresses', async () => {
  const user = userFixture()
  const service = createAddressService({ UserModel: { findById: async () => user } })
  for (let index = 0; index < 10; index += 1) {
    await service.addAddress('customer-1', address({ label: `Address ${index}` }))
  }
  await assert.rejects(
    service.addAddress('customer-1', address()),
    /at most 10 addresses/,
  )
})
