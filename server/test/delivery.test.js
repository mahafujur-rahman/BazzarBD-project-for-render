import test from 'node:test'
import assert from 'node:assert/strict'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/test'
process.env.JWT_ACCESS_SECRET = 'test-access-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const [
  { createDeliveryService },
  { migrateDeliveryZoneData },
  { default: StoreSettings },
] = await Promise.all([
  import('../src/services/deliveryService.js'),
  import('../src/scripts/migrateDeliveryZones.js'),
  import('../src/models/StoreSettings.js'),
])

function createService(settings) {
  return createDeliveryService({
    StoreSettingsModel: {
      findOne() {
        return { lean: async () => settings }
      },
    },
  })
}

test('flat nationwide delivery quote uses safe defaults without store settings', async () => {
  const quote = await createService(null).quoteDelivery()

  assert.deepEqual(quote, {
    deliveryFee: 60,
    estimatedDaysMin: 2,
    estimatedDaysMax: 3,
    enabledPaymentMethods: ['cod', 'sslcommerz'],
  })
})

test('flat delivery quote uses configured store pricing regardless of location', async () => {
  const service = createService({
    deliveryFee: 85,
    deliveryDaysMin: 3,
    deliveryDaysMax: 5,
    enabledPaymentMethods: ['cod'],
  })

  assert.deepEqual(await service.quoteDelivery(), {
    deliveryFee: 85,
    estimatedDaysMin: 3,
    estimatedDaysMax: 5,
    enabledPaymentMethods: ['cod'],
  })
})

test('invalid configured delivery pricing is rejected instead of silently falling back', async () => {
  await assert.rejects(
    createService({
      deliveryFee: -1,
      deliveryDaysMin: 4,
      deliveryDaysMax: 2,
    }).quoteDelivery(),
    (error) => error.statusCode === 503,
  )
})

test('store settings defaults and validates the flat delivery range', async () => {
  const defaults = new StoreSettings()
  assert.equal(defaults.deliveryFee, 60)
  assert.equal(defaults.deliveryDaysMin, 2)
  assert.equal(defaults.deliveryDaysMax, 3)

  const invalid = new StoreSettings({
    deliveryDaysMin: 5,
    deliveryDaysMax: 3,
  })
  await assert.rejects(
    invalid.validate(),
    /Maximum delivery days cannot be less than minimum delivery days/,
  )
})

test('legacy zone migration is dry-run by default and preserves order delivery snapshots', async () => {
  const orders = [{
    deliveryZone: 'legacy-zone-id',
    deliverySnapshot: {
      name: 'Old zone',
      charge: 90,
      estimatedDaysMin: 2,
      estimatedDaysMax: 4,
    },
    pricing: { deliveryFee: 90, grandTotal: 190 },
    shippingAddress: { district: 'Dhaka' },
  }]
  let zonesDropped = false
  const OrderModel = {
    countDocuments: async () => orders.filter((order) =>
      Object.hasOwn(order, 'deliveryZone') ||
      Object.hasOwn(order.deliverySnapshot, 'name'),
    ).length,
    collection: {
      async updateMany() {
        for (const order of orders) {
          delete order.deliveryZone
          delete order.deliverySnapshot.name
        }
        return { modifiedCount: 1 }
      },
    },
  }
  const database = {
    listCollections: () => ({ hasNext: async () => !zonesDropped }),
    collection: () => ({ countDocuments: async () => 1 }),
    async dropCollection() {
      zonesDropped = true
    },
  }

  const preview = await migrateDeliveryZoneData({ OrderModel, database })
  assert.equal(preview.dryRun, true)
  assert.equal(preview.ordersWithLegacyFields, 1)
  assert.equal(orders[0].deliverySnapshot.charge, 90)
  assert.equal(zonesDropped, false)

  const applied = await migrateDeliveryZoneData({
    OrderModel,
    database,
    apply: true,
  })
  assert.equal(applied.ordersUpdated, 1)
  assert.equal(zonesDropped, true)
  assert.equal('deliveryZone' in orders[0], false)
  assert.equal('name' in orders[0].deliverySnapshot, false)
  assert.deepEqual(orders[0].deliverySnapshot, {
    charge: 90,
    estimatedDaysMin: 2,
    estimatedDaysMax: 4,
  })
  assert.deepEqual(orders[0].pricing, { deliveryFee: 90, grandTotal: 190 })
  assert.deepEqual(orders[0].shippingAddress, { district: 'Dhaka' })
})
