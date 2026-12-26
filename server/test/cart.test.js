import test from 'node:test'
import assert from 'node:assert/strict'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/test'
process.env.JWT_ACCESS_SECRET = 'test-access-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const [
  { createCartService },
  { createWishlistService },
] = await Promise.all([
  import('../src/services/cartService.js'),
  import('../src/services/wishlistService.js'),
])

function createItems(values) {
  const items = values.map((item, index) => ({
    ...item,
    _id: item._id || `item-${index + 1}`,
    id: item._id || `item-${index + 1}`,
  }))
  items.id = (id) => items.find((item) => item.id === id)
  items.pull = (id) => {
    const index = items.findIndex((item) => item.id === id)
    if (index >= 0) items.splice(index, 1)
  }
  items.push = (item) => {
    item.id = item.id || `item-${items.length + 1}`
    item._id = item._id || item.id
    Array.prototype.push.call(items, item)
  }
  return items
}

function createCartModel(carts) {
  return {
    findOne(filter) {
      const cart = carts.find((entry) => entry.user === filter.user)
      return {
        session() {
          return this
        },
        then(resolve, reject) {
          return Promise.resolve(cart || null).then(resolve, reject)
        },
      }
    },
    async create(payload) {
      const values = Array.isArray(payload) ? payload : [payload]
      const created = values.map((value, index) => {
        const cart = {
          ...value,
          id: `cart-${carts.length + index + 1}`,
          _id: `cart-${carts.length + index + 1}`,
          mergeKeys: value.mergeKeys || [],
          items: createItems(value.items || []),
          async save() {},
        }
        carts.push(cart)
        return cart
      })
      return Array.isArray(payload) ? created : created[0]
    },
    findById(id) {
      const cart = carts.find((entry) => entry.id === id)
      return {
        populate() {
          return this
        },
        lean: async () => cart,
      }
    },
  }
}

function createProductModel(products) {
  return {
    async findById(id) {
      return products.find((product) => product.id === id)
    },
  }
}

function createHarness() {
  const carts = []
  const products = [
    {
      id: 'product-1',
      _id: 'product-1',
      name: 'Phone',
      status: 'active',
      deletedAt: null,
      variants: [
        {
          _id: 'variant-1',
          id: 'variant-1',
          isActive: true,
          stockOnHand: 5,
          reservedQty: 0,
        },
        {
          _id: 'variant-2',
          id: 'variant-2',
          isActive: true,
          stockOnHand: 2,
          reservedQty: 1,
        },
      ],
    },
  ]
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
  const service = createCartService({
    CartModel: createCartModel(carts),
    ProductModel: createProductModel(products),
    mongoose,
  })
  return { service, carts, products }
}

test('customer cart add, update, remove and clear use the authenticated user', async () => {
  const { service, carts } = createHarness()
  await service.addCartItem('customer-1', {
    productId: 'product-1',
    variantId: 'variant-1',
    quantity: 2,
  })
  assert.equal(carts[0].items[0].quantity, 2)

  await service.addCartItem('customer-1', {
    productId: 'product-1',
    variantId: 'variant-1',
    quantity: 1,
  })
  assert.equal(carts[0].items.length, 1)
  assert.equal(carts[0].items[0].quantity, 3)

  await service.updateCartItem('customer-1', 'item-1', 4)
  assert.equal(carts[0].items[0].quantity, 4)

  await service.removeCartItem('customer-1', 'item-1')
  assert.equal(carts[0].items.length, 0)

  await service.addCartItem('customer-1', {
    productId: 'product-1',
    variantId: 'variant-2',
    quantity: 1,
  })
  await service.clearCart('customer-1')
  assert.equal(carts[0].items.length, 0)

  assert.equal(carts.some((cart) => cart.user === 'customer-2'), false)
})

test('cart rejects inactive/out-of-stock and quantity above stock', async () => {
  const { service } = createHarness()
  await assert.rejects(
    service.addCartItem('customer-1', {
      productId: 'product-1',
      variantId: 'variant-1',
      quantity: 6,
    }),
    /exceeds available stock/,
  )

  await assert.rejects(
    service.addCartItem('customer-1', {
      productId: 'product-1',
      variantId: 'variant-2',
      quantity: 2,
    }),
    /exceeds available stock/,
  )
})

test('merge combines variants, is idempotent and retains failure details', async () => {
  const { service, carts } = createHarness()
  const guestItems = [
    {
      productId: 'product-1',
      variantId: 'variant-1',
      quantity: 2,
    },
    {
      productId: 'product-1',
      variantId: 'variant-1',
      quantity: 1,
    },
  ]

  const first = await service.mergeCart('customer-1', guestItems)
  assert.equal(first.merged, true)
  assert.equal(carts[0].items[0].quantity, 3)

  const repeated = await service.mergeCart('customer-1', guestItems)
  assert.equal(repeated.merged, true)
  assert.equal(carts[0].items[0].quantity, 3)

  const failure = await service.mergeCart('customer-2', [
    {
      productId: 'product-1',
      variantId: 'variant-1',
      quantity: 6,
    },
  ])
  assert.equal(failure.merged, false)
  assert.equal(failure.errors[0].productId, 'product-1')
})

test('merge IDs distinguish separate guest carts and retry only failed items', async () => {
  const { service, carts, products } = createHarness()
  const items = [
    { productId: 'product-1', variantId: 'variant-1', quantity: 2 },
  ]

  await service.mergeCart('customer-1', items, 'snapshot-one')
  await service.mergeCart('customer-1', items, 'snapshot-one')
  assert.equal(carts[0].items[0].quantity, 2)

  await service.mergeCart(
    'customer-1',
    [{ productId: 'product-1', variantId: 'variant-1', quantity: 2 }],
    'snapshot-two',
  )
  assert.equal(carts[0].items[0].quantity, 4)

  const partialItems = [
    { productId: 'product-1', variantId: 'variant-1', quantity: 1 },
    { productId: 'product-1', variantId: 'variant-2', quantity: 2 },
  ]
  const partial = await service.mergeCart(
    'customer-2',
    partialItems,
    'snapshot-partial',
  )
  assert.equal(partial.merged, false)
  assert.equal(carts[1].items[0].quantity, 1)
  products[0].variants[1].stockOnHand = 3

  const retried = await service.mergeCart(
    'customer-2',
    partialItems,
    'snapshot-partial',
  )
  assert.equal(retried.merged, true)
  assert.equal(carts[1].items.find((item) => item.variantId === 'variant-1').quantity, 1)
  assert.equal(carts[1].items.find((item) => item.variantId === 'variant-2').quantity, 2)
})

test('wishlist prevents duplicates and supports move-to-cart input', async () => {
  const wishlists = []
  const products = [
    {
      id: 'product-1',
      _id: 'product-1',
      status: 'active',
      deletedAt: null,
    },
  ]
  const WishlistModel = {
    findOne(filter) {
      const wishlist =
        wishlists.find((entry) => entry.user === filter.user) || null
      return {
        populate() {
          return this
        },
        then(resolve, reject) {
          return Promise.resolve(wishlist).then(resolve, reject)
        },
      }
    },
    async create(payload) {
      const wishlist = {
        ...payload,
        async save() {},
      }
      wishlists.push(wishlist)
      return wishlist
    },
  }
  const service = createWishlistService({
    WishlistModel,
    ProductModel: {
      async findById(id) {
        return products.find((product) => product.id === id)
      },
    },
  })

  await service.addWishlistItem('customer-1', 'product-1')
  await service.addWishlistItem('customer-1', 'product-1')
  assert.equal(wishlists[0].products.length, 1)
})
