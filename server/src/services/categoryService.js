import Category from '../models/Category.js'
import Product from '../models/Product.js'
import { ApiError } from '../utils/ApiError.js'

function duplicateError(error) {
  if (error?.code === 11000) {
    throw new ApiError(409, 'Category slug already exists')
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

const CATEGORY_FIELDS = [
  'name',
  'slug',
  'description',
  'image',
  'parentCategory',
  'sortOrder',
]

export function createCategoryService(dependencies = {}) {
  const CategoryModel = dependencies.CategoryModel || Category
  const ProductModel = dependencies.ProductModel || Product

  async function getDepth(categoryId) {
    let current = await CategoryModel.findById(categoryId)
    let depth = 1
    const seen = new Set()

    while (current?.parentCategory) {
      const parentId = current.parentCategory.toString()
      if (seen.has(parentId)) {
        throw new ApiError(422, 'Circular category hierarchy detected')
      }
      seen.add(parentId)
      current = await CategoryModel.findById(parentId)
      if (!current) {
        throw new ApiError(422, 'Parent category not found')
      }
      depth += 1
    }

    return depth
  }

  async function validateParent(categoryId, parentCategory) {
    if (!parentCategory) return
    if (categoryId && parentCategory.toString() === categoryId.toString()) {
      throw new ApiError(422, 'A category cannot be its own parent')
    }

    const parent = await CategoryModel.findById(parentCategory)
    if (!parent || parent.deletedAt || parent.status === 'archived') {
      throw new ApiError(422, 'Parent category does not exist or is archived')
    }



    async function getSubtreeDepth(categoryId) {
      if (!categoryId) return 1
      const children = await CategoryModel.find({
        parentCategory: categoryId,
      }).lean()

      let depth = 1
      for (const child of children) {
        depth = Math.max(
          depth,
          1 + (await getSubtreeDepth(child.id || child._id)),
        )
      }
      return depth
    }

    let cursor = parent
    const seen = new Set([categoryId?.toString()].filter(Boolean))
    while (cursor?.parentCategory) {
      const parentId = cursor.parentCategory.toString()
      if (seen.has(parentId)) {
        throw new ApiError(422, 'Circular category hierarchy detected')
      }
      seen.add(parentId)
      cursor = await CategoryModel.findById(parentId)
    }

    const parentDepth = await getDepth(parent.id || parent._id)
    const subtreeDepth = await getSubtreeDepth(categoryId)
    if (parentDepth + subtreeDepth > 3) {
      throw new ApiError(422, 'Category nesting cannot exceed three levels')
    }
  }

  async function createCategory(payload) {
    const fields = pickFields(payload, [...CATEGORY_FIELDS, 'status'])
    await validateParent(null, fields.parentCategory)
    try {
      return await CategoryModel.create({
        ...fields,
        status: fields.status || 'active',
        deletedAt: null,
      })
    } catch (error) {
      return duplicateError(error)
    }
  }

  async function updateCategory(categoryId, payload) {
    const category = await CategoryModel.findById(categoryId)
    if (!category || category.deletedAt) {
      throw new ApiError(404, 'Category not found')
    }

    const fields = pickFields(payload, CATEGORY_FIELDS)
    if (fields.parentCategory !== undefined) {
      await validateParent(categoryId, fields.parentCategory)
    }

    Object.assign(category, fields)
    try {
      await category.save()
      return category
    } catch (error) {
      return duplicateError(error)
    }
  }

  async function updateCategoryStatus(categoryId, status) {
    const category = await CategoryModel.findById(categoryId)
    if (!category || category.deletedAt) {
      throw new ApiError(404, 'Category not found')
    }
    category.status = status
    await category.save()
    return category
  }

  async function archiveCategory(categoryId) {
    const category = await CategoryModel.findById(categoryId)
    if (!category || category.deletedAt) {
      throw new ApiError(404, 'Category not found')
    }

    const referenced = await ProductModel.exists({
      category: category.id || category._id,
      deletedAt: null,
    })
    if (referenced) {
      category.status = 'archived'
      category.deletedAt = new Date()
      await category.save()
      return category
    }

    category.status = 'archived'
    category.deletedAt = new Date()
    await category.save()
    return category
  }

  async function listCategories() {
    return CategoryModel.find({
      status: 'active',
      deletedAt: null,
    })
      .sort({ sortOrder: 1, name: 1 })
      .lean()
  }

  async function listAdminCategories() {
    return CategoryModel.find({ deletedAt: null })
      .sort({ sortOrder: 1, name: 1 })
      .lean()
  }

  async function getCategory(slug) {
    const category = await CategoryModel.findOne({
      slug,
      status: 'active',
      deletedAt: null,
    }).lean()
    if (!category) throw new ApiError(404, 'Category not found')
    return category
  }

  return {
    createCategory,
    updateCategory,
    updateCategoryStatus,
    archiveCategory,
    listCategories,
    listAdminCategories,
    getCategory,
  }
}

const categoryService = createCategoryService()

export const createCategory = categoryService.createCategory
export const updateCategory = categoryService.updateCategory
export const updateCategoryStatus = categoryService.updateCategoryStatus
export const archiveCategory = categoryService.archiveCategory
export const listCategories = categoryService.listCategories
export const listAdminCategories = categoryService.listAdminCategories
export const getCategory = categoryService.getCategory
