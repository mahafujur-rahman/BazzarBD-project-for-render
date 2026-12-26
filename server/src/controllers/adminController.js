import {
  createCategory,
  createCoupon,
  createProduct,
  adjustInventory,
  dashboardStats,
  dashboardOverview,
  getCustomer,
  getSettings,
  listCustomers,
  listInventory,
  listInventoryMovements,
  listPayments,
  listOrders,
  updateCustomerStatus,
  updateSettings,
  updateOrderStatus,
} from '../services/adminService.js'
import {
  createCustomer,
  deleteCustomer,
  updateCustomer,
} from '../services/adminCustomerService.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ApiResponse } from '../utils/ApiResponse.js'

export const dashboardController = asyncHandler(async (_req, res) =>
  res.json({ success: true, data: await dashboardStats() }),
)

export const dashboardOverviewController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await dashboardOverview({ from: req.query.from, to: req.query.to }),
    'Dashboard overview retrieved',
  ),
)

export const customersController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await listCustomers(req.query),
    'Customers retrieved',
  ),
)

export const customerController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await getCustomer(req.params.id),
    'Customer retrieved',
  ),
)

export const customerStatusController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await updateCustomerStatus(req.params.id, req.body.status),
    'Customer status updated',
  ),
)

export const customerCreateController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await createCustomer(req.body),
    'Customer created',
    201,
  ),
)

export const customerUpdateController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await updateCustomer(req.params.id, req.body),
    'Customer updated',
  ),
)

export const customerDeleteController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await deleteCustomer(req.params.id),
    'Customer deleted',
  ),
)

export const inventoryController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await listInventory(req.query),
    'Inventory retrieved',
  ),
)

export const inventoryAdjustController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await adjustInventory({
      productId: req.body.productId,
      variantId: req.body.variantId,
      quantity: Number(req.body.quantity),
      reason: req.body.reason,
      actorId: req.user.id,
    }),
    'Inventory adjusted',
  ),
)

export const inventoryMovementsController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await listInventoryMovements(req.query),
    'Inventory movements retrieved',
  ),
)

export const paymentsController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await listPayments({
      search: req.query.search,
      gateway: req.query.gateway,
      status: req.query.status,
      recordType: req.query.recordType,
      page: req.query.page === undefined ? undefined : Number(req.query.page),
      limit: req.query.limit === undefined ? undefined : Number(req.query.limit),
    }),
    'Payments retrieved',
  ),
)

export const settingsController = asyncHandler(async (_req, res) =>
  ApiResponse.send(res, await getSettings(), 'Settings retrieved'),
)

export const settingsUpdateController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await updateSettings(req.body),
    'Settings updated',
  ),
)

export const categoryController = asyncHandler(async (req, res) =>
  res.status(201).json({ success: true, data: await createCategory(req.body) }),
)

export const productController = asyncHandler(async (req, res) =>
  res.status(201).json({ success: true, data: await createProduct(req.body) }),
)

export const ordersController = asyncHandler(async (_req, res) =>
  res.json({ success: true, data: await listOrders() }),
)

export const orderStatusController = asyncHandler(async (req, res) =>
  res.json({
    success: true,
    data: await updateOrderStatus(req.params.id, req.body.status),
  }),
)

export const couponController = asyncHandler(async (req, res) =>
  res.status(201).json({ success: true, data: await createCoupon(req.body) }),
)
