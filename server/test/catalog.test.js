import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { Router } from 'express'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/test'
process.env.JWT_ACCESS_SECRET = 'test-access-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'

const [
  { default: Category },
  { default: Product },
  { createCategoryService },
  { createProductService },
  { createApp },
  { default: catalogRoutes },
] = await Promise.all([
  import('../src/models/Category.js'),
  import('../src/models/Product.js'),
  import('../src/services/categoryService.js'),
  import('../src/services/productService.js'),
  import('../src/app.js'),
  import('../src/routes/catalogRoutes.js'),
])

function fakeCategoryModel(categories) {
  return {
    async create(payload) {
      const document = {
        ...payload,
        id: `category-${categories.length + 1}`,
        _id: `category-${categories.length + 1}`,
        async save() {},
      }
      categories.push(document)
      return document
    },
    async findById(id) {
      return categories.find((item) => item.id === id || item._id === id)
    },
    findOne() {
      return {
        lean: async () => null,
      }
    },
    find(filter = {}) {
      return {
        select() {
          return this
        },
        sort() {
          return this
        },
        lean: async () =>
          categories.filter((category) =>
            Object.entries(filter).every(
              ([key, value]) => category[key] === value,
            ),
          ),
      }
    },
  }
}

function fakeProductModel(products = []) {
  return {
    async create(payload) {
      const document = {
        ...payload,
        id: `product-${products.length + 1}`,
        _id: `product-${products.length + 1}`,
        async save() {},
      }
      products.push(document)
      return document
    },
    async findById(id) {
      return products.find((item) => item.id === id || item._id === id)
    },
    async exists() {
      return true
    },
  }
}

test('Category model supports hierarchy fields and validates required data', async () => {
  const category = new Category({
    name: 'Electronics',
    slug: 'electronics',
    description: 'Devices',
    parentCategory: null,
    sortOrder: 1,
    status: 'active',
  })
  await category.validate()

  const invalid = new Category({
    name: 'Invalid',
    slug: 'invalid',
    status: 'unknown',
  })
  await assert.rejects(invalid.validate(), /status/)
})

test('Category service rejects self-parent, invalid parent and depth overflow', async () => {
  const categories = [
    {
      id: 'root',
      _id: 'root',
      name: 'Root',
      status: 'active',
      deletedAt: null,
      parentCategory: null,
    },
    {
      id: 'level-2',
      _id: 'level-2',
      name: 'Level 2',
      status: 'active',
      deletedAt: null,
      parentCategory: 'root',
    },
    {
      id: 'level-3',
      _id: 'level-3',
      name: 'Level 3',
      status: 'active',
      deletedAt: null,
      parentCategory: 'level-2',
    },
  ]
  const service = createCategoryService({
    CategoryModel: fakeCategoryModel(categories),
    ProductModel: fakeProductModel(),
  })

  await assert.rejects(
    service.updateCategory('root', { parentCategory: 'root' }),
    /own parent/,
  )
  await assert.rejects(
    service.createCategory({ name: 'Bad', slug: 'bad', parentCategory: 'missing' }),
    /Parent category/,
  )
  await assert.rejects(
    service.createCategory({
      name: 'Too deep',
      slug: 'too-deep',
      parentCategory: 'level-3',
    }),
    /three levels/,
  )
})

test('Category service detects circular hierarchy and archives referenced category', async () => {
  const categories = [
    {
      id: 'a',
      _id: 'a',
      name: 'A',
      status: 'active',
      deletedAt: null,
      parentCategory: null,
      async save() {},
    },
    {
      id: 'b',
      _id: 'b',
      name: 'B',
      status: 'active',
      deletedAt: null,
      parentCategory: 'a',
      async save() {},
    },
  ]
  const service = createCategoryService({
    CategoryModel: fakeCategoryModel(categories),
    ProductModel: fakeProductModel(),
  })

  await assert.rejects(
    service.updateCategory('a', { parentCategory: 'b' }),
    /Circular/,
  )

  const archived = await service.archiveCategory('a')
  assert.equal(archived.status, 'archived')
  assert.ok(archived.deletedAt)
})

test('Product model enforces variants, price, stock and reservation rules', async () => {
  const valid = new Product({
    name: 'Phone',
    slug: 'phone',
    description: 'Phone',
    category: '507f1f77bcf86cd799439011',
    status: 'active',
    variants: [
      {
        sku: 'PHONE-1',
        price: 100,
        stockOnHand: 10,
        reservedQty: 2,
      },
    ],
  })
  await valid.validate()

  const noVariants = new Product({
    name: 'No variants',
    slug: 'no-variants',
    description: 'No variants',
    category: '507f1f77bcf86cd799439011',
    variants: [],
  })
  await assert.rejects(noVariants.validate(), /At least one variant/)

  const invalidStock = new Product({
    name: 'Bad stock',
    slug: 'bad-stock',
    description: 'Bad stock',
    category: '507f1f77bcf86cd799439011',
    variants: [
      {
        sku: 'BAD-STOCK',
        price: 0,
        stockOnHand: 2,
        reservedQty: 3,
      },
    ],
  })
  await assert.rejects(invalidStock.validate(), /Price|Reserved/)

  const fractionalPrice = new Product({
    name: 'Fractional',
    slug: 'fractional',
    description: 'Fractional',
    category: '507f1f77bcf86cd799439011',
    variants: [
      { sku: 'FRACTIONAL', price: 1.5, stockOnHand: 0, reservedQty: 0 },
    ],
  })
  await assert.rejects(fractionalPrice.validate(), /positive integer BDT/)
})

test('Product service validates category, variants and duplicate errors', async () => {
  const categories = [
    {
      id: 'active-category',
      _id: 'active-category',
      status: 'active',
      deletedAt: null,
    },
  ]
  const products = []
  const ProductModel = fakeProductModel(products)
  ProductModel.create = async () => {
    const error = new Error('duplicate')
    error.code = 11000
    throw error
  }
  const service = createProductService({
    CategoryModel: fakeCategoryModel(categories),
    ProductModel,
  })

  await assert.rejects(
    service.createProduct({
      name: 'No variants',
      slug: 'no-variants',
      description: 'No variants',
      category: 'active-category',
      variants: [],
    }),
    /at least one variant/,
  )

  await assert.rejects(
    service.createProduct({
      name: 'Invalid category',
      slug: 'invalid-category',
      description: 'Invalid category',
      category: 'missing',
      variants: [{ sku: 'X', price: 10, stockOnHand: 1 }],
    }),
    /Category must exist/,
  )

  await assert.rejects(
    service.createProduct({
      name: 'Duplicate',
      slug: 'duplicate',
      description: 'Duplicate',
      category: 'active-category',
      variants: [{ sku: 'X', price: 10, stockOnHand: 1 }],
    }),
    /slug or variant SKU/,
  )
})

test('generic product edits preserve inventory and new variants start at zero stock', async () => {
  const product = {
    id: 'product-1',
    _id: 'product-1',
    deletedAt: null,
    images: [],
    variants: [
      {
        _id: 'variant-existing',
        sku: 'OLD-SKU',
        price: 100,
        stockOnHand: 14,
        reservedQty: 4,
        lowStockThreshold: 2,
        isActive: true,
      },
    ],
    async save() {},
  }
  const service = createProductService({
    CategoryModel: fakeCategoryModel([]),
    ProductModel: {
      async findById() {
        return product
      },
      async exists() {
        return true
      },
    },
  })

  await service.updateProduct('product-1', {
    variants: [
      {
        _id: 'variant-existing',
        sku: 'NEW-SKU',
        price: 125,
        stockOnHand: 1,
        reservedQty: 0,
      },
      {
        sku: 'NEW-VARIANT',
        price: 90,
        stockOnHand: 50,
        reservedQty: 0,
      },
    ],
  })

  assert.equal(product.variants[0].price, 125)
  assert.equal(product.variants[0].stockOnHand, 14)
  assert.equal(product.variants[0].reservedQty, 4)
  assert.equal(product.variants[1].stockOnHand, 0)
  assert.equal(product.variants[1].reservedQty, 0)
})

test('admin product list applies bounded pagination and escaped filters', async () => {
  let capturedFilter
  let capturedSkip
  let capturedLimit
  const ProductModel = {
    find(filter) {
      capturedFilter = filter
      const query = {
        populate() { return query },
        sort() { return query },
        skip(value) { capturedSkip = value; return query },
        limit(value) { capturedLimit = value; return query },
        lean: async () => [{ _id: 'product-1' }],
      }
      return query
    },
    async countDocuments() { return 21 },
  }
  const service = createProductService({ ProductModel })
  const result = await service.listAdminProducts({
    search: 'x.*',
    status: 'draft',
    category: 'category-1',
    page: 2,
    limit: 10,
  })

  assert.equal(capturedFilter.deletedAt, null)
  assert.equal(capturedFilter.status, 'draft')
  assert.equal(capturedFilter.category, 'category-1')
  assert.equal(capturedFilter.$or[0].name.$regex, 'x\\.\\*')
  assert.equal(capturedSkip, 10)
  assert.equal(capturedLimit, 10)
  assert.deepEqual(result.pagination, { page: 2, limit: 10, total: 21, pages: 3 })
})

test('category and product writes ignore protected request fields', async () => {
  const categories = []
  const CategoryModel = fakeCategoryModel(categories)
  const categoryService = createCategoryService({
    CategoryModel,
    ProductModel: fakeProductModel(),
  })
  const category = await categoryService.createCategory({
    name: 'Visible',
    slug: 'visible',
    _id: 'attacker-id',
    deletedAt: new Date(),
  })
  assert.equal(category._id, 'category-1')
  assert.equal(category.deletedAt, null)

  const products = []
  const productService = createProductService({
    CategoryModel: fakeCategoryModel([
      {
        id: 'active-category',
        _id: 'active-category',
        status: 'active',
        deletedAt: null,
      },
    ]),
    ProductModel: fakeProductModel(products),
  })
  const product = await productService.createProduct({
    name: 'Allowed',
    slug: 'allowed',
    description: 'Allowed',
    category: 'active-category',
    variants: [{ sku: 'ALLOWED', price: 10, stockOnHand: 0 }],
    rating: { average: 5, count: 100 },
    deletedAt: new Date(),
  })
  assert.equal(product.deletedAt, null)
  assert.equal(product.rating, undefined)
})

test('Product public query is explicit, active-only and page-limited', async () => {
  let capturedFilter
  let capturedSort
  let capturedSkip
  let capturedLimit
  const ProductModel = {
    find(filter) {
      capturedFilter = filter
      return {
        populate() {
          return this
        },
        sort(value) {
          capturedSort = value
          return this
        },
        skip(value) {
          capturedSkip = value
          return this
        },
        limit(value) {
          capturedLimit = value
          return this
        },
        lean: async () => [],
      }
    },
    async countDocuments() {
      return 0
    },
  }
  const CategoryModel = fakeCategoryModel([
    {
      id: 'active-category',
      _id: 'active-category',
      status: 'active',
      deletedAt: null,
    },
  ])
  CategoryModel.find = () => ({
    select() {
      return this
    },
    lean: async () => [
      { id: 'active-category', _id: 'active-category' },
    ],
  })
  const service = createProductService({ CategoryModel, ProductModel })

  const result = await service.listProducts({
    q: 'phone',
    category: 'active-category',
    minPrice: 100,
    maxPrice: 500,
    inStock: true,
    sort: 'price_asc',
    page: 2,
    limit: 50,
  })

  assert.equal(capturedFilter.status, 'active')
  assert.equal(capturedFilter.deletedAt, null)
  assert.deepEqual(capturedFilter.$or, [
    { name: { $regex: 'phone', $options: 'i' } },
    { slug: { $regex: 'phone', $options: 'i' } },
    { brand: { $regex: 'phone', $options: 'i' } },
    { shortDescription: { $regex: 'phone', $options: 'i' } },
    { description: { $regex: 'phone', $options: 'i' } },
  ])
  assert.equal(capturedFilter.category, 'active-category')
  assert.deepEqual(capturedFilter.variants, {
    $elemMatch: { price: { $gte: 100, $lte: 500 } },
  })
  assert.deepEqual(capturedSort, { 'variants.0.price': 1 })
  assert.equal(capturedSkip, 50)
  assert.equal(capturedLimit, 50)
  assert.equal(result.pagination.page, 2)
})

test('public product route rejects unknown and contradictory filters', async () => {
  const router = Router()
  router.use(catalogRoutes)
  const app = createApp({
    apiRouter: router,
    corsOrigins: ['http://localhost:5173'],
    readinessCheck: async () => true,
    rateLimitOptions: { windowMs: 60_000, limit: 10 },
  })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const baseUrl = `http://127.0.0.1:${server.address().port}`

  try {
    const unknown = await fetch(`${baseUrl}/api/v1/products?where=anything`)
    assert.equal(unknown.status, 422)
    const contradictory = await fetch(
      `${baseUrl}/api/v1/products?minPrice=500&maxPrice=100`,
    )
    assert.equal(contradictory.status, 422)
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    )
  }
})
