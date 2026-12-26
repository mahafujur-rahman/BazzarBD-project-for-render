import {
  archiveProduct,
  createProduct,
  getProduct,
  getProductById,
  getAdminProduct,
  listAdminProducts,
  listFeaturedProducts,
  listProducts,
  updateProduct,
  updateProductStatus,
} from '../services/productService.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ApiResponse } from '../utils/ApiResponse.js'

function parsePublicFilters(query) {
  return {
    q: query.q,
    category: query.category,
    minPrice:
      query.minPrice === undefined ? undefined : Number(query.minPrice),
    maxPrice:
      query.maxPrice === undefined ? undefined : Number(query.maxPrice),
    inStock:
      query.inStock === undefined ? undefined : query.inStock === 'true',
    sort: query.sort,
    page: query.page === undefined ? undefined : Number(query.page),
    limit: query.limit === undefined ? undefined : Number(query.limit),
  }
}

export const listProductsController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await listProducts(parsePublicFilters(req.query)),
    'Products retrieved',
  ),
)

export const listFeaturedProductsController = asyncHandler(async (_req, res) =>
  ApiResponse.send(
    res,
    await listFeaturedProducts(),
    'Featured products retrieved',
  ),
)

export const getProductController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await getProduct(req.params.slug),
    'Product retrieved',
  ),
)

export const getProductByIdController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await getProductById(req.params.id),
    'Product retrieved',
  ),
)

export const listAdminProductsController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await listAdminProducts({
      search: req.query.search,
      status: req.query.status,
      category: req.query.category,
      page: req.query.page === undefined ? undefined : Number(req.query.page),
      limit: req.query.limit === undefined ? undefined : Number(req.query.limit),
    }),
    'Admin products retrieved',
  ),
)

export const getAdminProductController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await getAdminProduct(req.params.id),
    'Admin product retrieved',
  ),
)

export const createProductController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await createProduct(req.body),
    'Product created',
    201,
  ),
)

export const updateProductController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await updateProduct(req.params.id, req.body),
    'Product updated',
  ),
)

export const updateProductStatusController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await updateProductStatus(req.params.id, req.body.status),
    'Product status updated',
  ),
)

export const archiveProductController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await archiveProduct(req.params.id),
    'Product archived',
  ),
)
