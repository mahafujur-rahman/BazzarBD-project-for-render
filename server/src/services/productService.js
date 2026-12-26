import Category from '../models/Category.js'
import Product from '../models/Product.js'
import {
  cleanupOrphans as cleanupUploadedOrphans,
  deleteProductImage,
} from './uploadService.js'
import { ApiError } from '../utils/ApiError.js'
import { parsePagination, buildPagination } from '../utils/pagination.js'

function duplicateError(error) {
  if (error?.code === 11000) {
    throw new ApiError(409, 'Product slug or variant SKU already exists')
  }
  throw error
}

function pickFields(source, fields) {
  return Object.fromEntries(
    fields
      .filter((field) => source[field] !== undefined)
      .map((field) => [field, source[field]]),
  )
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const PRODUCT_FIELDS = [
  'name',
  'slug',
  'description',
  'shortDescription',
  'category',
  'brand',
  'images',
  'variants',
  'isFeatured',
  'seo',
]

function normalizeVariants(variants) {
  const skus = variants.map((variant) => variant.sku.toUpperCase())
  if (new Set(skus).size !== skus.length) {
    throw new ApiError(409, 'Variant SKU already exists')
  }
  return variants.map((variant) => ({
    ...variant,
    sku: variant.sku.toUpperCase(),
  }))
}

export function createProductService(dependencies = {}) {
  const CategoryModel = dependencies.CategoryModel || Category
  const ProductModel = dependencies.ProductModel || Product
  const cleanupOrphans = dependencies.cleanupOrphans || cleanupUploadedOrphans
  const deleteManagedImage = dependencies.deleteManagedImage || deleteProductImage

  async function assertActiveCategory(categoryId) {
    const resolvedId =
      categoryId && typeof categoryId === 'object'
        ? categoryId._id || categoryId.id
        : categoryId
    const category = await CategoryModel.findById(resolvedId)
    if (
      !category ||
      category.deletedAt ||
      category.status !== 'active'
    ) {
      throw new ApiError(422, 'Category must exist and be active')
    }

  }

  async function getActiveCategoryIds() {
    const categories = await CategoryModel.find({
      status: 'active',
      deletedAt: null,
    })
      .select('_id')
      .lean()
    return categories.map((category) => category._id || category.id)
  }

  async function createProduct(payload) {
    const fields = pickFields(payload, [...PRODUCT_FIELDS, 'status'])
    if (!fields.variants?.length) {
      throw new ApiError(422, 'A product requires at least one variant')
    }
    await assertActiveCategory(fields.category)
    const variants = normalizeVariants(fields.variants)

    try {
      return await ProductModel.create({
        ...fields,
        variants,
        status: fields.status || 'draft',
        deletedAt: null,
      })
    } catch (error) {
      await cleanupOrphans(fields.images || [])
      return duplicateError(error)
    }
  }

  async function updateProduct(productId, payload) {
    const product = await ProductModel.findById(productId)
    if (!product || product.deletedAt) {
      throw new ApiError(404, 'Product not found')
    }
    const fields = pickFields(payload, PRODUCT_FIELDS)
    if (fields.category) {
      await assertActiveCategory(fields.category)
    }
    const requestedVariants = fields.variants
      ? normalizeVariants(fields.variants)
      : null
    delete fields.variants

    const oldImages = [...(product.images || [])]
    const imagesExplicitlyProvided = Object.prototype.hasOwnProperty.call(
      fields,
      'images',
    )
    const nextImages = imagesExplicitlyProvided ? fields.images : oldImages

    Object.assign(product, fields)
    try {
      if (requestedVariants) updateEditableVariants(product, requestedVariants)
      await product.save()
      if (imagesExplicitlyProvided) {
        const nextIds = new Set(
          nextImages.map((image) => image.publicId),
        )
        const removed = oldImages.filter(
          (image) => !nextIds.has(image.publicId),
        )
        await cleanupRemovedImages(removed)
      }
      return product
    } catch (error) {
      if (imagesExplicitlyProvided) {
        const oldIds = new Set(oldImages.map((image) => image.publicId))
        const newlyAdded = nextImages.filter(
          (image) => !oldIds.has(image.publicId),
        )
        await cleanupOrphans(newlyAdded)
      }
      return duplicateError(error)
    }

    async function cleanupRemovedImages(images) {
      for (const image of images) {
        const referenced = await ProductModel.exists({
          'images.publicId': image.publicId,
          deletedAt: null,
        })
        if (!referenced) {
          try {
            await deleteManagedImage(image.publicId)
          } catch {
            // Old assets remain available if Cloudinary cleanup fails.
          }
        }
      }
    }
  }

  function updateEditableVariants(product, incomingVariants) {
    const existingVariants = [...(product.variants || [])]
    const byId = new Map(
      existingVariants
        .filter((variant) => variant._id || variant.id)
        .map((variant) => [String(variant._id || variant.id), variant]),
    )
    const incomingIds = new Set()
    for (const incoming of incomingVariants) {
      const existing = incoming._id
        ? byId.get(String(incoming._id))
        : null
      if (existing) {
        incomingIds.add(String(existing._id || existing.id))
        for (const field of [
          'sku',
          'attributes',
          'price',
          'compareAtPrice',
          'lowStockThreshold',
          'isActive',
        ]) {
          if (incoming[field] !== undefined) existing[field] = incoming[field]
        }
        continue
      }

      const newVariant = { ...incoming }
      delete newVariant._id
      product.variants.push({
        ...newVariant,
        stockOnHand: 0,
        reservedQty: 0,
      })
    }

    for (const existing of existingVariants) {
      const id = String(existing._id || existing.id)
      if (incomingIds.has(id)) continue
      if (existing.reservedQty > 0) {
        throw new ApiError(409, 'Variants with reserved stock cannot be removed')
      }
      if (typeof product.variants.pull === 'function') {
        product.variants.pull(existing._id || existing.id)
      } else {
        product.variants = product.variants.filter(
          (variant) => String(variant._id || variant.id) !== id,
        )
      }
    }
  }

  async function updateProductStatus(productId, status) {
    const product = await ProductModel.findById(productId)
    if (!product || product.deletedAt) {
      throw new ApiError(404, 'Product not found')
    }
    if (status === 'active') {
      await assertActiveCategory(product.category)
    }
    product.status = status
    await product.save()
    return product
  }

  async function archiveProduct(productId) {
    const product = await ProductModel.findById(productId)
    if (!product || product.deletedAt) {
      throw new ApiError(404, 'Product not found')
    }
    product.status = 'archived'
    product.deletedAt = new Date()
    await product.save()
    return product
  }

  async function listProducts(filters) {
    const pagination = parsePagination(filters, {
      defaultPage: 1,
      defaultLimit: 12,
      maxLimit: 50,
    })
    const filter = {
      status: 'active',
      deletedAt: null,
    }

    if (filters.category) {
      await assertActiveCategory(filters.category)
      filter.category = filters.category
    } else {
      const activeCategoryIds = await getActiveCategoryIds()
      filter.category = { $in: activeCategoryIds }
    }

    if (filters.q) {
      const query = escapeRegex(String(filters.q).trim().slice(0, 100))
      const searchRegex = { $regex: query, $options: 'i' }
      filter.$or = [
        { name: searchRegex },
        { slug: searchRegex },
        { brand: searchRegex },
        { shortDescription: searchRegex },
        { description: searchRegex },
      ]
    }

    const priceBounds = {}
    if (filters.minPrice !== undefined) {
      priceBounds.$gte = filters.minPrice
    }
    if (filters.maxPrice !== undefined) {
      priceBounds.$lte = filters.maxPrice
    }
    if (Object.keys(priceBounds).length) {
      filter.variants = { $elemMatch: { price: priceBounds } }
    }

    if (filters.inStock !== undefined) {
      const available = filters.inStock
      filter.$expr = {
        [available ? '$gt' : '$eq']: [
          {
            $size: {
              $filter: {
                input: '$variants',
                as: 'variant',
                cond: {
                  $gt: [
                    {
                      $subtract: [
                        '$$variant.stockOnHand',
                        '$$variant.reservedQty',
                      ],
                    },
                    0,
                  ],
                },
              },
            },
          },
          0,
        ],
      }
    }

    let sort = { createdAt: -1 }
    if (filters.sort === 'price_asc') sort = { 'variants.0.price': 1 }
    if (filters.sort === 'price_desc') sort = { 'variants.0.price': -1 }

    const [items, total] = await Promise.all([
      ProductModel.find(filter)
        .populate('category', 'name slug')
        .sort(sort)
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      ProductModel.countDocuments(filter),
    ])

    return {
      items,
      pagination: buildPagination({
        page: pagination.page,
        limit: pagination.limit,
        total,
      }),
    }
  }

  async function listFeaturedProducts() {
    const activeCategoryIds = await getActiveCategoryIds()
    return ProductModel.find({
      status: 'active',
      isFeatured: true,
      deletedAt: null,
      category: { $in: activeCategoryIds },
    })
      .populate('category', 'name slug')
      .sort({ createdAt: -1 })
      .lean()
  }

  async function getProduct(slug) {
    const product = await ProductModel.findOne({
      slug,
      status: 'active',
      deletedAt: null,
    })
      .populate('category', 'name slug')
      .lean()
    if (!product) throw new ApiError(404, 'Product not found')
    await assertActiveCategory(product.category)
    return product
  }

  async function getProductById(productId) {
    const product = await ProductModel.findOne({
      _id: productId,
      status: 'active',
      deletedAt: null,
    })
      .populate('category', 'name slug')
      .lean()
    if (!product) throw new ApiError(404, 'Product not found')
    await assertActiveCategory(product.category)
    return product
  }

  async function listAdminProducts({ search, status, category, page, limit } = {}) {
    const pagination = parsePagination({ page, limit }, {
      defaultPage: 1,
      defaultLimit: 20,
      maxLimit: 50,
    })
    const filter = { deletedAt: null }
    if (status) filter.status = status
    if (category) filter.category = category
    if (search) {
      const safeSearch = String(search).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { slug: { $regex: safeSearch, $options: 'i' } },
      ]
    }
    const [items, total] = await Promise.all([
      ProductModel.find(filter)
        .populate('category', 'name slug')
        .sort({ createdAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
      ProductModel.countDocuments(filter),
    ])
    return {
      items,
      pagination: buildPagination({
        page: pagination.page,
        limit: pagination.limit,
        total,
      }),
    }
  }

  async function getAdminProduct(productId) {
    const product = await ProductModel.findOne({
      _id: productId,
      deletedAt: null,
    })
      .populate('category', 'name slug')
      .lean()
    if (!product) throw new ApiError(404, 'Product not found')
    return product
  }

  return {
    createProduct,
    updateProduct,
    updateProductStatus,
    archiveProduct,
    listProducts,
    listFeaturedProducts,
    getProduct,
    getProductById,
    listAdminProducts,
    getAdminProduct,
  }
}

const productService = createProductService()

export const createProduct = productService.createProduct
export const updateProduct = productService.updateProduct
export const updateProductStatus = productService.updateProductStatus
export const archiveProduct = productService.archiveProduct
export const listProducts = productService.listProducts
export const listFeaturedProducts = productService.listFeaturedProducts
export const getProduct = productService.getProduct
export const getProductById = productService.getProductById
export const listAdminProducts = productService.listAdminProducts
export const getAdminProduct = productService.getAdminProduct
