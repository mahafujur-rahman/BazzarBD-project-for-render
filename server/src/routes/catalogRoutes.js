import { Router } from 'express'
import {
  getCategoryController,
  listCategoriesController,
} from '../controllers/categoryController.js'
import {
  getProductController,
  getProductByIdController,
  listFeaturedProductsController,
  listProductsController,
} from '../controllers/productController.js'
import { param, query } from 'express-validator'
import { validateRequest } from '../middleware/validateRequest.js'

const router = Router()

router.get('/categories', listCategoriesController)
router.get(
  '/categories/:slug',
  [param('slug').trim().isLength({ min: 2 })],
  validateRequest,
  getCategoryController,
)
router.get(
  '/products',
  [
    query('q').optional().isString().trim().isLength({ max: 100 }),
    query('category').optional().isMongoId(),
    query('minPrice').optional().isInt({ min: 0 }),
    query('maxPrice').optional().isInt({ min: 0 }),
    query('inStock').optional().isIn(['true', 'false']),
    query('sort')
      .optional()
      .isIn(['newest', 'price_asc', 'price_desc']),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 50 }),
    query().custom((value) => {
      const allowed = new Set([
        'q',
        'category',
        'minPrice',
        'maxPrice',
        'inStock',
        'sort',
        'page',
        'limit',
      ])
      if (Object.keys(value).some((key) => !allowed.has(key))) {
        throw new Error('Unsupported product filter')
      }
      if (
        value.minPrice !== undefined &&
        value.maxPrice !== undefined &&
        Number(value.minPrice) > Number(value.maxPrice)
      ) {
        throw new Error('minPrice cannot exceed maxPrice')
      }
      return true
    }),
  ],
  validateRequest,
  listProductsController,
)
router.get('/products/featured', listFeaturedProductsController)
router.get(
  '/products/:slug',
  [param('slug').trim().isLength({ min: 2 })],
  validateRequest,
  getProductController,
)
router.get(
  '/products/id/:id',
  [param('id').isMongoId()],
  validateRequest,
  getProductByIdController,
)

export default router
