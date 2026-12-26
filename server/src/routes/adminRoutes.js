import { Router } from 'express'
import { body, param, query } from 'express-validator'
import {
  dashboardController,
  dashboardOverviewController,
  customerController,
  customerCreateController,
  customerDeleteController,
  customersController,
  customerStatusController,
  customerUpdateController,
  inventoryAdjustController,
  inventoryController,
  inventoryMovementsController,
  paymentsController,
  settingsController,
  settingsUpdateController,
} from '../controllers/adminController.js'
import {
  deleteProductImageController,
  uploadProductImagesController,
} from '../controllers/uploadController.js'
import { productImageUpload } from '../middleware/upload.js'
import {
  archiveCategoryController,
  createCategoryController,
  listAdminCategoriesController,
  updateCategoryController,
  updateCategoryStatusController,
} from '../controllers/categoryController.js'
import {
  archiveProductController,
  createProductController,
  getAdminProductController,
  listAdminProductsController,
  updateProductController,
  updateProductStatusController,
} from '../controllers/productController.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { ORDER_STATUS_VALUES } from '../utils/orderStatus.js'
import {
  adminOrderController,
  adminOrdersController,
  adminOrderStatusController,
  adminTrackingController,
} from '../controllers/orderController.js'
import {
  codConfirmController,
  reconcileController,
} from '../controllers/paymentController.js'
import {
  adminReviewsController,
  moderateReviewController,
} from '../controllers/reviewController.js'
import {
  archiveCouponController,
  createCouponController,
  listCouponsController,
  updateCouponController,
} from '../controllers/couponController.js'

const router = Router()

router.use(requireAuth, requireRole('admin'))
router.get('/dashboard', dashboardController)
router.get(
  '/dashboard/overview',
  [
    query('from').optional().isISO8601(),
    query('to').optional().isISO8601(),
    query('to').optional().custom((value, { req }) => {
      if (value && req.query.from && new Date(value) < new Date(req.query.from)) {
        throw new Error('to must be on or after from')
      }
      return true
    }),
  ],
  validateRequest,
  dashboardOverviewController,
)
router.get(
  '/customers',
  [
    query('search').optional().isString().isLength({ max: 100 }),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 50 }),
  ],
  validateRequest,
  customersController,
)
router.post(
  '/customers',
  [
    body('name').isString().trim().isLength({ min: 1, max: 120 }),
    body('email').isEmail().normalizeEmail(),
    body('phone')
      .optional({ checkFalsy: true })
      .matches(/^(?:\+?8801[3-9]\d{8}|01[3-9]\d{8})$/),
  ],
  validateRequest,
  customerCreateController,
)
router.get('/customers/:id', [param('id').isMongoId()], validateRequest, customerController)
router.patch(
  '/customers/:id',
  [
    param('id').isMongoId(),
    body('name').optional().isString().trim().isLength({ min: 1, max: 120 }),
    body('email').optional().isEmail().normalizeEmail(),
    body('phone')
      .optional({ checkFalsy: true })
      .matches(/^(?:\+?8801[3-9]\d{8}|01[3-9]\d{8})$/),
  ],
  validateRequest,
  customerUpdateController,
)
router.patch(
  '/customers/:id/status',
  [
    param('id').isMongoId(),
    body('status').isIn(['active', 'blocked']),
  ],
  validateRequest,
  customerStatusController,
)
router.delete(
  '/customers/:id',
  [param('id').isMongoId()],
  validateRequest,
  customerDeleteController,
)
router.get(
  '/inventory',
  [
    query('search').optional().isString().isLength({ max: 100 }),
    query('filter').optional().isIn(['low', 'out']),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 50 }),
  ],
  validateRequest,
  inventoryController,
)
router.get(
  '/inventory/movements',
  [query('productId').optional().isMongoId(), query('variantId').optional().isMongoId()],
  validateRequest,
  inventoryMovementsController,
)
router.post(
  '/inventory/adjust',
  [
    body('productId').isMongoId(),
    body('variantId').isMongoId(),
    body('quantity').isInt({ min: -100000, max: 100000 }),
    body('reason').isString().trim().isLength({ min: 1, max: 500 }),
  ],
  validateRequest,
  inventoryAdjustController,
)
router.get('/categories', listAdminCategoriesController)
router.get(
  '/payments',
  [
    query('search').optional().isString().isLength({ max: 100 }),
    query('gateway').optional().isIn(['sslcommerz', 'cod']),
    query('status').optional().isIn([
      'pending',
      'processing',
      'paid',
      'failed',
      'cancelled',
      'refunded',
    ]),
    query('recordType').optional().isIn(['payment', 'refund']),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 50 }),
  ],
  validateRequest,
  paymentsController,
)
router.get('/reviews', adminReviewsController)
router.patch(
  '/reviews/:id/moderation',
  [
    param('id').isMongoId(),
    body('status').isIn(['pending', 'approved', 'rejected']),
    body('moderationNote').optional().isString().trim().isLength({ max: 1000 }),
  ],
  validateRequest,
  moderateReviewController,
)
router.get('/coupons', listCouponsController)
router.post(
  '/coupons',
  [
    body('code').isString().trim().matches(/^[A-Za-z0-9_-]{2,50}$/),
    body('description').optional().isString().trim().isLength({ max: 500 }),
    body('discountType').isIn(['fixed', 'percentage']),
    body('discountValue').isInt({ min: 1 }),
    body('discountValue').custom((value, { req }) => {
      if (req.body.discountType === 'percentage' && Number(value) > 100) {
        throw new Error('Percentage discount cannot exceed 100')
      }
      return true
    }),
    body('minimumOrderAmount').optional().isInt({ min: 0 }),
    body('maximumDiscount').optional({ nullable: true }).isInt({ min: 0 }),
    body('usageLimit').optional().isInt({ min: 1 }),
    body('perUserLimit').optional().isInt({ min: 1 }),
    body('startsAt').optional().isISO8601(),
    body('expiresAt').optional().isISO8601(),
    body('expiresAt').optional().custom((value, { req }) => {
      if (value && req.body.startsAt && new Date(value) <= new Date(req.body.startsAt)) {
        throw new Error('Coupon expiry must be after its start date')
      }
      return true
    }),
    body('status').optional().isIn(['active', 'inactive', 'archived']),
  ],
  validateRequest,
  createCouponController,
)
router.patch(
  '/coupons/:id',
  [
    param('id').isMongoId(),
    body('code').optional().isString().trim().matches(/^[A-Za-z0-9_-]{2,50}$/),
    body('description').optional().isString().trim().isLength({ max: 500 }),
    body('discountType').optional().isIn(['fixed', 'percentage']),
    body('discountValue').optional().isInt({ min: 1 }),
    body('discountValue').optional().custom((value, { req }) => {
      if ((req.body.discountType === 'percentage' || req.coupon?.discountType === 'percentage') && Number(value) > 100) {
        throw new Error('Percentage discount cannot exceed 100')
      }
      return true
    }),
    body('minimumOrderAmount').optional().isInt({ min: 0 }),
    body('maximumDiscount').optional({ nullable: true }).isInt({ min: 0 }),
    body('usageLimit').optional().isInt({ min: 1 }),
    body('perUserLimit').optional().isInt({ min: 1 }),
    body('startsAt').optional({ nullable: true }).isISO8601(),
    body('expiresAt').optional({ nullable: true }).isISO8601(),
    body('status').optional().isIn(['active', 'inactive', 'archived']),
  ],
  validateRequest,
  updateCouponController,
)
router.delete(
  '/coupons/:id',
  [param('id').isMongoId()],
  validateRequest,
  archiveCouponController,
)
router.get('/settings', settingsController)
router.patch(
  '/settings',
  [
    body('storeName').optional().trim().isLength({ min: 1, max: 120 }),
    body('contactEmail').optional({ checkFalsy: true }).isEmail(),
    body('contactPhone').optional().isString().isLength({ max: 20 }),
    body('logoUrl').optional({ checkFalsy: true }).isURL(),
    body('minimumOrderAmount').optional().isInt({ min: 0 }),
    body('lowStockThreshold').optional().isInt({ min: 0 }),
    body('deliveryFee').optional().isInt({ min: 0 }),
    body('deliveryDaysMin').optional().isInt({ min: 1 }),
    body('deliveryDaysMax').optional().isInt({ min: 1 }),
    body('enabledPaymentMethods').optional().isArray({ min: 1 }),
    body('enabledPaymentMethods.*').optional().isIn(['cod', 'sslcommerz']),
    body('seo').optional().isObject(),
    body('seo.title').optional({ checkFalsy: true }).isString().isLength({ max: 160 }),
    body('seo.description').optional({ checkFalsy: true }).isString().isLength({ max: 320 }),
    body('seo.keywords').optional().isArray({ max: 30 }),
    body('seo.keywords.*').optional().isString().isLength({ max: 50 }),
    body('socialLinks').optional().isObject(),
    body('socialLinks.facebook').optional({ checkFalsy: true }).isURL(),
    body('socialLinks.instagram').optional({ checkFalsy: true }).isURL(),
    body('socialLinks.youtube').optional({ checkFalsy: true }).isURL(),
  ],
  validateRequest,
  settingsUpdateController,
)
router.get(
  '/orders',
  [
    query('search').optional().isString().isLength({ max: 100 }),
    query('paymentStatus').optional().isIn(['pending', 'paid', 'failed', 'refunded']),
    query('orderStatus').optional().isIn(ORDER_STATUS_VALUES),
    query('from').optional().isISO8601(),
    query('to').optional().isISO8601(),
    query('to').optional().custom((value, { req }) => {
      if (value && req.query.from && new Date(value) < new Date(req.query.from)) {
        throw new Error('to must be on or after from')
      }
      return true
    }),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 50 }),
  ],
  validateRequest,
  adminOrdersController,
)
router.get(
  '/orders/:id',
  [param('id').isMongoId()],
  validateRequest,
  adminOrderController,
)
router.patch(
  '/orders/:id/status',
  [
    param('id').isMongoId(),
    body('status').optional().isIn(ORDER_STATUS_VALUES),
    body('action').optional().isIn(['reject_return', 'complete_refund']),
    body('note').optional().isString().trim().isLength({ max: 500 }),
    body().custom((value) => {
      if (
        !value.status &&
        !['reject_return', 'complete_refund'].includes(value.action)
      ) {
        throw new Error('status is required')
      }
      return true
    }),
  ],
  validateRequest,
  adminOrderStatusController,
)
router.patch(
  '/orders/:id/tracking',
  [
    param('id').isMongoId(),
    body('carrier').isString().notEmpty(),
    body('trackingNumber').isString().notEmpty(),
  ],
  validateRequest,
  adminTrackingController,
)
router.post(
  '/orders/:id/cod/collect',
  [
    param('id').isMongoId(),
    body('note').optional().isString().trim().isLength({ max: 500 }),
  ],
  validateRequest,
  codConfirmController,
)
router.post(
  '/payments/:id/reconcile',
  [
    param('id').isMongoId(),
    body('note').isString().notEmpty(),
  ],
  validateRequest,
  reconcileController,
)
router.post(
  '/categories',
  [
    body('name').trim().isLength({ min: 2 }),
    body('slug').trim().isLength({ min: 2 }),
    body('description').optional().isString(),
    body('image').optional().isObject(),
    body('image.url').optional().isURL(),
    body('image.publicId').optional().isString(),
    body('parentCategory').optional({ nullable: true }).isMongoId(),
    body('sortOrder').optional().isInt({ min: 0 }),
    body('status').optional().isIn(['active', 'inactive', 'archived']),
  ],
  validateRequest,
  createCategoryController,
)
router.patch(
  '/categories/:id',
  [
    param('id').isMongoId(),
    body('name').optional().trim().isLength({ min: 2 }),
    body('slug').optional().trim().isLength({ min: 2 }),
    body('description').optional().isString(),
    body('image').optional({ nullable: true }).isObject(),
    body('image.url').optional().isURL(),
    body('image.publicId').optional().isString(),
    body('parentCategory').optional({ nullable: true }).isMongoId(),
    body('sortOrder').optional().isInt({ min: 0 }),
  ],
  validateRequest,
  updateCategoryController,
)
router.patch(
  '/categories/:id/status',
  [
    param('id').isMongoId(),
    body('status').isIn(['active', 'inactive', 'archived']),
  ],
  validateRequest,
  updateCategoryStatusController,
)
router.delete(
  '/categories/:id',
  [param('id').isMongoId()],
  validateRequest,
  archiveCategoryController,
)

router.get(
  '/products',
  [
    query('search').optional().isString().trim().isLength({ max: 100 }),
    query('status').optional().isIn(['draft', 'active', 'archived']),
    query('category').optional().isMongoId(),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 50 }),
  ],
  validateRequest,
  listAdminProductsController,
)
router.get(
  '/products/:id',
  [param('id').isMongoId()],
  validateRequest,
  getAdminProductController,
)
router.post(
  '/products',
  [
    body('name').trim().isLength({ min: 2 }),
    body('slug').trim().isLength({ min: 2 }),
    body('description').isString().isLength({ min: 1 }),
    body('shortDescription').optional().isString(),
    body('category').isMongoId(),
    body('brand').optional().isString(),
    body('images').optional().isArray({ max: 5 }),
    body('images.*.url').optional().isURL(),
    body('images.*.publicId').optional().isString(),
    body('images.*.alt').optional().isString(),
    body('images.*.isPrimary').optional().isBoolean(),
    body('images.*.sortOrder').optional().isInt({ min: 0 }),
    body('variants').isArray({ min: 1 }),
    body('variants').custom((variants) =>
      variants.every(
        (variant) =>
          Number(variant.reservedQty) <= Number(variant.stockOnHand),
      ),
    ),
    body('variants.*.sku').isString().notEmpty(),
    body('variants.*.attributes').optional().isArray(),
    body('variants.*.attributes.*.name').optional().isString(),
    body('variants.*.attributes.*.value').optional().isString(),
    body('variants.*.price').isInt({ min: 1 }),
    body('variants.*.compareAtPrice').optional().isInt({ min: 1 }),
    body('variants.*.stockOnHand').isInt({ min: 0 }),
    body('variants.*.reservedQty').isInt({ min: 0 }),
    body('variants.*.lowStockThreshold').optional().isInt({ min: 0 }),
    body('variants.*.isActive').optional().isBoolean(),
    body('status').optional().isIn(['draft', 'active', 'archived']),
    body('isFeatured').optional().isBoolean(),
  ],
  validateRequest,
  createProductController,
)
router.patch(
  '/products/:id',
  [
    param('id').isMongoId(),
    body('name').optional().trim().isLength({ min: 2 }),
    body('slug').optional().trim().isLength({ min: 2 }),
    body('description').optional().isString(),
    body('shortDescription').optional().isString(),
    body('category').optional().isMongoId(),
    body('brand').optional().isString(),
    body('images').optional().isArray({ max: 5 }),
    body('images.*.url').optional().isURL(),
    body('images.*.publicId').optional().isString(),
    body('images.*.alt').optional().isString(),
    body('images.*.isPrimary').optional().isBoolean(),
    body('images.*.sortOrder').optional().isInt({ min: 0 }),
    body('seo').optional().isObject(),
    body('seo.title').optional().isString(),
    body('seo.description').optional().isString(),
    body('seo.keywords').optional().isArray(),
    body('seo.keywords.*').optional().isString(),
    body('isFeatured').optional().isBoolean(),
    body('variants').optional().isArray({ min: 1 }),
    body('variants').optional().custom((variants) =>
      Array.isArray(variants) && variants.every((variant) =>
        variant && typeof variant === 'object' &&
        !Object.hasOwn(variant, 'stockOnHand') &&
        !Object.hasOwn(variant, 'reservedQty'),
      ),
    ).withMessage('Use inventory adjustment to change variant stock'),
    body('variants.*.sku').optional().isString().notEmpty(),
    body('variants.*.attributes').optional().isArray(),
    body('variants.*.attributes.*.name').optional().isString(),
    body('variants.*.attributes.*.value').optional().isString(),
    body('variants.*.price').optional().isInt({ min: 1 }),
    body('variants.*.compareAtPrice').optional().isInt({ min: 1 }),
    body('variants.*.stockOnHand').optional().isInt({ min: 0 }),
    body('variants.*.reservedQty').optional().isInt({ min: 0 }),
    body('variants.*.lowStockThreshold').optional().isInt({ min: 0 }),
    body('variants.*.isActive').optional().isBoolean(),
  ],
  validateRequest,
  updateProductController,
)
router.patch(
  '/products/:id/status',
  [
    param('id').isMongoId(),
    body('status').isIn(['draft', 'active', 'archived']),
  ],
  validateRequest,
  updateProductStatusController,
)
router.delete(
  '/products/:id',
  [param('id').isMongoId()],
  validateRequest,
  archiveProductController,
)
router.post(
  '/uploads/product-images',
  productImageUpload,
  uploadProductImagesController,
)
router.delete(
  '/uploads/product-images',
  [body('publicId').isString().notEmpty()],
  validateRequest,
  deleteProductImageController,
)

export default router
