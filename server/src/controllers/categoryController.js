import {
  archiveCategory,
  createCategory,
  getCategory,
  listCategories,
  listAdminCategories,
  updateCategory,
  updateCategoryStatus,
} from '../services/categoryService.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ApiResponse } from '../utils/ApiResponse.js'

export const listCategoriesController = asyncHandler(async (_req, res) =>
  ApiResponse.send(
    res,
    await listCategories(),
    'Categories retrieved',
  ),
)

export const listAdminCategoriesController = asyncHandler(async (_req, res) =>
  ApiResponse.send(
    res,
    await listAdminCategories(),
    'Admin categories retrieved',
  ),
)

export const getCategoryController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await getCategory(req.params.slug),
    'Category retrieved',
  ),
)

export const createCategoryController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await createCategory(req.body),
    'Category created',
    201,
  ),
)

export const updateCategoryController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await updateCategory(req.params.id, req.body),
    'Category updated',
  ),
)

export const updateCategoryStatusController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await updateCategoryStatus(req.params.id, req.body.status),
    'Category status updated',
  ),
)

export const archiveCategoryController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await archiveCategory(req.params.id),
    'Category archived',
  ),
)
