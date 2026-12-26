import test from 'node:test'
import assert from 'node:assert/strict'
import { createInventoryAdjustmentService } from '../src/services/inventoryAdjustmentService.js'

function createHarness({ modified = true, stockOnHand = 8, reservedQty = 3 } = {}) {
  const product = {
    id: 'product-1',
    _id: 'product-1',
    deletedAt: null,
    variants: [
      {
        _id: 'variant-1',
        stockOnHand,
        reservedQty,
      },
    ],
  }
  product.variants.id = (id) =>
    product.variants.find((variant) => variant._id === id)
  const movements = []
  const sessions = {
    async withTransaction(callback) {
      await callback()
    },
    async endSession() {},
  }
  const ProductModel = {
    findById() {
      return { session: async () => product }
    },
    async updateOne(filter, update) {
      assert.equal(
        filter.variants.$elemMatch.reservedQty,
        product.variants[0].reservedQty,
      )
      if (!modified) return { modifiedCount: 0 }
      product.variants[0].stockOnHand += update.$inc['variants.$.stockOnHand']
      return { modifiedCount: 1 }
    },
  }
  const MovementModel = {
    async create(entries, options) {
      assert.equal(options.session, sessions)
      movements.push(...entries)
    },
  }
  const service = createInventoryAdjustmentService({
    ProductModel,
    MovementModel,
    mongooseInstance: { startSession: async () => sessions },
  })
  return { service, product, movements }
}

test('inventory adjustment atomically updates stock and writes the movement', async () => {
  const harness = createHarness()
  const result = await harness.service({
    productId: 'product-1',
    variantId: 'variant-1',
    quantity: -2,
    reason: 'Damaged stock count',
    actorId: 'admin-1',
  })

  assert.equal(result.stockOnHand, 6)
  assert.equal(result.available, 3)
  assert.equal(harness.movements.length, 1)
  assert.equal(harness.movements[0].stockOnHandBefore, 8)
  assert.equal(harness.movements[0].stockOnHandAfter, 6)
  assert.equal(harness.movements[0].note, 'Damaged stock count')
})

test('inventory adjustment rejects concurrent stock changes without a movement', async () => {
  const harness = createHarness({ modified: false })
  await assert.rejects(
    harness.service({
      productId: 'product-1',
      variantId: 'variant-1',
      quantity: 1,
      reason: 'Receipt',
      actorId: 'admin-1',
    }),
    /Inventory changed/,
  )
  assert.equal(harness.movements.length, 0)
})

test('zero quantity sets stock to zero and rejects removal with reservations', async () => {
  const harness = createHarness({ stockOnHand: 8, reservedQty: 0 })
  const result = await harness.service({
    productId: 'product-1',
    variantId: 'variant-1',
    quantity: 0,
    reason: 'Physical stock count',
    actorId: 'admin-1',
  })

  assert.equal(result.stockOnHand, 0)
  assert.equal(result.available, 0)
  assert.equal(harness.movements.length, 1)
  assert.equal(harness.movements[0].quantity, 8)

  const reservedHarness = createHarness({ stockOnHand: 8, reservedQty: 3 })
  await assert.rejects(
    reservedHarness.service({
      productId: 'product-1',
      variantId: 'variant-1',
      quantity: 0,
      reason: 'Physical stock count',
      actorId: 'admin-1',
    }),
    /Stock cannot be below reserved quantity/,
  )
  assert.equal(reservedHarness.movements.length, 0)
})
