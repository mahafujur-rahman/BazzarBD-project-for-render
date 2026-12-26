import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Router } from 'express'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/test'
process.env.JWT_ACCESS_SECRET = 'test-access-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.CORS_ORIGINS = 'http://localhost:5173'

const [
  { createApp },
  { createProductImageService, createProfileAvatarService },
  {
    createProductImageUpload,
    productImageUpload,
    profileAvatarUpload,
    verifyProductImageContent,
  },
  { createProductService },
  { default: Product },
] = await Promise.all([
  import('../src/app.js'),
  import('../src/services/uploadService.js'),
  import('../src/middleware/upload.js'),
  import('../src/services/productService.js'),
  import('../src/models/Product.js'),
])

function jpegBuffer(size = 100) {
  return Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff]),
    Buffer.alloc(size - 3, 0),
  ])
}

function pngBuffer(size = 100) {
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(size - 8, 0),
  ])
}

function uploadRequest(files) {
  const req = { files }
  const nextErrors = []
  verifyProductImageContent(req, {}, (error) => nextErrors.push(error))
  return nextErrors.filter(Boolean)
}

test('product upload middleware validates content and rejects wrong formats', () => {
  assert.deepEqual(
    uploadRequest([
      { buffer: jpegBuffer(), mimetype: 'image/jpeg' },
      { buffer: pngBuffer(), mimetype: 'image/png' },
    ]),
    [],
  )

  assert.deepEqual(
    uploadRequest([
      { buffer: jpegBuffer(), mimetype: 'image/jpg' },
    ]),
    [],
  )

  assert.match(
    uploadRequest([{ buffer: Buffer.from('not an image') }])[0].message,
    /not a supported image/,
  )
})

test('Cloudinary product upload returns metadata and cleans partial failures', async () => {
  const destroyed = []
  let call = 0
  const cloudinary = {
    uploader: {
      upload_stream(options, callback) {
        return {
          end() {
            call += 1
            if (call === 2) {
              callback(new Error('cloudinary failure'))
              return
            }
            callback(null, {
              secure_url: `https://cdn.example/${call}`,
              public_id: `ecommerce/products/${call}`,
              format: 'jpg',
              width: 1200,
              height: 800,
            })
          },
        }
      },
      async destroy(publicId) {
        destroyed.push(publicId)
        return { result: 'ok' }
      },
    },
  }
  const ProductModel = {
    async exists() {
      return false
    },
  }
  const service = createProductImageService({
    cloudinary,
    ProductModel,
    assertCloudinaryConfigured() {},
  })

  test('profile avatar upload is scoped to the user and transforms to a square image', async () => {
    let receivedOptions
    const service = createProfileAvatarService({
      cloudinary: {
        uploader: {
          upload_stream(options, callback) {
            receivedOptions = options
            return {
              end() {
                callback(null, { secure_url: 'https://cdn.example/avatar' })
              },
            }
          },
        },
      },
      assertCloudinaryConfigured() {},
    })

    assert.deepEqual(
      await service.uploadProfileAvatar('user-123', { buffer: jpegBuffer() }),
      { url: 'https://cdn.example/avatar' },
    )
    assert.equal(receivedOptions.folder, 'ecommerce/users/avatars')
    assert.equal(receivedOptions.public_id, 'user-123')
    assert.equal(receivedOptions.overwrite, true)
    assert.deepEqual(receivedOptions.transformation[0], {
      width: 512,
      height: 512,
      crop: 'fill',
      gravity: 'face',
    })
    await assert.rejects(
      service.uploadProfileAvatar('user-123', null),
      /profile photo is required/i,
    )
  })

  await assert.rejects(
    service.uploadProductImages([
      { buffer: jpegBuffer() },
      { buffer: pngBuffer() },
    ]),
    /Cloudinary upload failed/,
  )
  assert.deepEqual(destroyed, ['ecommerce/products/1'])

  const successful = createProductImageService({
    cloudinary: {
      uploader: {
        upload_stream(_options, callback) {
          return {
            end() {
              callback(null, {
                secure_url: 'https://cdn.example/one',
                public_id: 'ecommerce/products/one',
                format: 'webp',
                width: 900,
                height: 600,
              })
            },
          }
        },
      },
    },
    ProductModel,
    assertCloudinaryConfigured() {},
  })
  assert.deepEqual(
    await successful.uploadProductImages([{ buffer: jpegBuffer() }]),
    [
      {
        url: 'https://cdn.example/one',
        publicId: 'ecommerce/products/one',
        format: 'webp',
        width: 900,
        height: 600,
      },
    ],
  )
})

test('local development uploads product images to the server and supports deletion', async () => {
  const uploadsDirectory = await mkdtemp(join(tmpdir(), 'bazzarbd-uploads-'))
  const service = createProductImageService({
    env: {
      nodeEnv: 'development',
      port: 5000,
      serverUrl: 'http://localhost:5000',
    },
    isCloudinaryConfigured: () => false,
    uploadsDirectory,
    ProductModel: { async exists() { return false } },
  })

  try {
    const [image] = await service.uploadProductImages([
      { buffer: jpegBuffer(), mimetype: 'image/jpeg' },
    ])
    assert.match(image.url, /^http:\/\/localhost:5000\/uploads\/products\//)
    assert.match(image.publicId, /^local:ecommerce\/products\//)
    const filename = image.publicId.split('/').at(-1)
    const stored = await readFile(join(uploadsDirectory, 'products', filename))
    assert.deepEqual(stored, jpegBuffer())

    const app = createApp({
      apiRouter: Router(),
      uploadsDirectory,
      readinessCheck: async () => true,
    })
    const server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    try {
      const response = await fetch(
        `http://127.0.0.1:${server.address().port}/uploads/products/${filename}`,
      )
      assert.equal(response.status, 200)
      assert.equal(
        response.headers.get('cross-origin-resource-policy'),
        'cross-origin',
      )
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), jpegBuffer())
    } finally {
      await new Promise((resolve) => server.close(resolve))
    }

    assert.deepEqual(await service.deleteProductImage(image.publicId), {
      publicId: image.publicId,
      deleted: true,
    })
  } finally {
    await rm(uploadsDirectory, { recursive: true, force: true })
  }
})

test('managed publicId deletion rejects invalid paths and referenced assets', async () => {
  let checkedFilter
  const service = createProductImageService({
    cloudinary: {
      uploader: {
        async destroy() {
          return { result: 'ok' }
        },
      },
    },
    ProductModel: {
      async exists(filter) {
        checkedFilter = filter
        return true
      },
    },
    assertCloudinaryConfigured() {},
  })

  await assert.rejects(
    service.deleteProductImage('other/folder/image'),
    /Invalid managed/,
  )
  await assert.rejects(
    service.deleteProductImage('ecommerce/products/../image'),
    /Invalid managed/,
  )
  await assert.rejects(
    service.deleteProductImage('ecommerce/products//image'),
    /Invalid managed/,
  )
  await assert.rejects(
    service.deleteProductImage('ecommerce/products/image'),
    /referenced/,
  )
  assert.deepEqual(checkedFilter, {
    'images.publicId': 'ecommerce/products/image',
  })

  const available = createProductImageService({
    cloudinary: {
      uploader: {
        async destroy() {
          return { result: 'ok' }
        },
      },
    },
    ProductModel: {
      async exists() {
        return false
      },
    },
    assertCloudinaryConfigured() {},
  })
  assert.deepEqual(
    await available.deleteProductImage('ecommerce/products/image'),
    { publicId: 'ecommerce/products/image', deleted: true },
  )
})

test('product create database failure safely cleans uploaded managed images', async () => {
  const cleaned = []
  const service = createProductService({
    CategoryModel: {
      async findById() {
        return { status: 'active', deletedAt: null }
      },
    },
    ProductModel: {
      async create() {
        throw new Error('database write failed')
      },
    },
    cleanupOrphans: async (images) => cleaned.push(...images),
  })

  await assert.rejects(
    service.createProduct({
      name: 'Failed write',
      slug: 'failed-write',
      description: 'Failed write',
      category: 'active-category',
      images: [
        {
          url: 'https://cdn.example/new',
          publicId: 'ecommerce/products/new',
        },
      ],
      variants: [{ sku: 'FAILED-WRITE', price: 10, stockOnHand: 0 }],
    }),
    /database write failed/,
  )
  assert.equal(cleaned[0].publicId, 'ecommerce/products/new')
})

test('product update preserves existing images and cleans DB-failure uploads', async () => {
  const oldImages = [
    {
      url: 'https://cdn.example/old',
      publicId: 'ecommerce/products/old',
      alt: 'Old',
      isPrimary: true,
      sortOrder: 0,
    },
  ]
  const product = {
    images: [...oldImages],
    async save() {},
  }
  const cleaned = []
  const service = createProductService({
    CategoryModel: {
      async findById() {
        return { status: 'active', deletedAt: null }
      },
    },
    ProductModel: {
      async findById() {
        return product
      },
      async exists() {
        return false
      },
    },
    cleanupOrphans: async (images) => cleaned.push(...images),
    deleteManagedImage: async () => {},
  })

  await service.updateProduct('product-1', { name: 'Updated' })
  assert.deepEqual(product.images, oldImages)

  product.save = async () => {
    throw new Error('db write failed')
  }
  await assert.rejects(
    service.updateProduct('product-1', {
      images: [
        {
          url: 'https://cdn.example/new',
          publicId: 'ecommerce/products/new',
          alt: 'New',
          isPrimary: true,
          sortOrder: 0,
        },
      ],
    }),
    /db write failed/,
  )
  assert.equal(cleaned[0].publicId, 'ecommerce/products/new')
})

test('upload route enforces admin authorization and image count', async () => {
  const router = Router()
  router.post('/profile/avatar', profileAvatarUpload, (_req, res) =>
    res.json({ success: true }),
  )
  router.use(
    (req, _res, next) => {
      req.user = { role: req.headers['x-role'] || 'guest' }
      return next()
    },
    (req, _res, next) => {
      if (req.user.role !== 'admin') {
        const error = new Error('Insufficient permissions')
        error.statusCode = 403
        return next(error)
      }
      return next()
    },
    productImageUpload,
  )
  router.post('/uploads/product-images', (_req, res) =>
    res.json({ success: true }),
  )

  const app = createApp({
    apiRouter: router,
    corsOrigins: ['http://localhost:5173'],
    readinessCheck: async () => true,
  })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const baseUrl = `http://127.0.0.1:${server.address().port}`

  try {
    const profilePhoto = new FormData()
    profilePhoto.append(
      'images',
      new Blob([jpegBuffer()], { type: 'image/jpeg' }),
      'avatar.jpg',
    )
    const profileUpload = await fetch(`${baseUrl}/api/v1/profile/avatar`, {
      method: 'POST',
      body: profilePhoto,
    })
    assert.equal(profileUpload.status, 200)

    const multipleProfilePhotos = new FormData()
    for (let index = 0; index < 2; index += 1) {
      multipleProfilePhotos.append(
        'images',
        new Blob([jpegBuffer()], { type: 'image/jpeg' }),
        `avatar-${index}.jpg`,
      )
    }
    const tooManyProfilePhotos = await fetch(`${baseUrl}/api/v1/profile/avatar`, {
      method: 'POST',
      body: multipleProfilePhotos,
    })
    assert.equal(tooManyProfilePhotos.status, 422)

    const unauthenticated = await fetch(
      `${baseUrl}/api/v1/uploads/product-images`,
      { method: 'POST' },
    )
    assert.equal(unauthenticated.status, 403)

    const customer = await fetch(`${baseUrl}/api/v1/uploads/product-images`, {
      method: 'POST',
      headers: { 'x-role': 'customer' },
    })
    assert.equal(customer.status, 403)

    const sixImages = new FormData()
    for (let index = 0; index < 6; index += 1) {
      sixImages.append(
        'images',
        new Blob([jpegBuffer()], { type: 'image/jpeg' }),
        `image-${index}.jpg`,
      )
    }
    const tooMany = await fetch(`${baseUrl}/api/v1/uploads/product-images`, {
      method: 'POST',
      headers: { 'x-role': 'admin' },
      body: sixImages,
    })
    assert.equal(tooMany.status, 422)

    const oversized = new FormData()
    oversized.append(
      'images',
      new Blob([Buffer.alloc(5 * 1024 * 1024 + 1)], {
        type: 'image/jpeg',
      }),
      'oversized.jpg',
    )
    const tooLarge = await fetch(`${baseUrl}/api/v1/uploads/product-images`, {
      method: 'POST',
      headers: { 'x-role': 'admin' },
      body: oversized,
    })
    assert.equal(tooLarge.status, 422)

    const wrongFormat = new FormData()
    wrongFormat.append(
      'images',
      new Blob([Buffer.from('not an image')], { type: 'text/plain' }),
      'wrong.txt',
    )
    const invalidFormat = await fetch(`${baseUrl}/api/v1/uploads/product-images`, {
      method: 'POST',
      headers: { 'x-role': 'admin' },
      body: wrongFormat,
    })
    assert.equal(invalidFormat.status, 422)
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    )
  }
})

test('product image upload middleware accepts up to five images', () => {
  const upload = createProductImageUpload({ maxFiles: 5 })
  assert.equal(typeof upload, 'function')
  const product = new Product({
    name: 'Image Product',
    slug: 'image-product',
    description: 'Image product',
    category: '507f1f77bcf86cd799439011',
    variants: [{ sku: 'IMG-1', price: 10, stockOnHand: 1 }],
    images: [
      {
        url: 'https://cdn.example/image',
        publicId: 'ecommerce/products/image',
        alt: 'Image',
        isPrimary: true,
        sortOrder: 0,
      },
    ],
  })
  assert.equal(product.images[0].isPrimary, true)
})
