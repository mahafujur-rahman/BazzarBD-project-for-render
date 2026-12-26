import Category from '../models/Category.js'
import Product from '../models/Product.js'
import { ApiError } from '../utils/ApiError.js'

export async function listCategories() {
  return Category.find({ isActive: true }).sort({ name: 1 }).lean()
}

export async function listProducts({ search, category, page = 1, limit = 12 }) {
  const filter = { isActive: true }
  if (search) filter.$text = { $search: search }
  if (category) {
    const found = await Category.findOne({ slug: category, isActive: true })
    if (found) filter.category = found.id
  }

  const skip = (Number(page) - 1) * Number(limit)
  const [items, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    Product.countDocuments(filter),
  ])

  return {
    items,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      pages: Math.ceil(total / Number(limit)),
    },
  }
}

export async function getProduct(slug) {
  const product = await Product.findOne({ slug, isActive: true })
    .populate('category', 'name slug')
    .lean()
  if (!product) throw new ApiError(404, 'Product not found')
  return product
}
