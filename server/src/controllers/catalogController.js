import {
  getProduct,
  listCategories,
  listProducts,
} from '../services/catalogService.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const categoriesController = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await listCategories() })
})

export const productsController = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await listProducts(req.query) })
})

export const productController = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getProduct(req.params.slug) })
})
