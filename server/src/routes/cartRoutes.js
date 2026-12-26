import { Router } from 'express'
import { body, param } from 'express-validator'
import {
  addCartController,
  clearCartController,
  getCartController,
  mergeCartController,
  removeCartController,
  updateCartController,
} from '../controllers/cartController.js'
import { authenticate, authorizeRoles } from '../middleware/auth.js'
import { validateRequest } from '../middleware/validateRequest.js'

const router = Router()

router.use(authenticate, authorizeRoles('customer'))
router.get('/', getCartController)
router.post(
  '/items',
  [
    body('productId').isMongoId(),
    body('variantId').isMongoId(),
    body('quantity').isInt({ min: 1 }),
  ],
  validateRequest,
  addCartController,
)
router.patch(
  '/items/:itemId',
  [
    param('itemId').isMongoId(),
    body('quantity').isInt({ min: 1 }),
  ],
  validateRequest,
  updateCartController,
)
router.delete(
  '/items/:itemId',
  [param('itemId').isMongoId()],
  validateRequest,
  removeCartController,
)
router.delete('/', clearCartController)
router.post(
  '/merge',
  [
    body('mergeId').isUUID(),
    body('items').isArray(),
    body('items.*.productId').isMongoId(),
    body('items.*.variantId').isMongoId(),
    body('items.*.quantity').isInt({ min: 1 }),
  ],
  validateRequest,
  mergeCartController,
)

export default router
