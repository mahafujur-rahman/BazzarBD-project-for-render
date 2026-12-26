import { Router } from 'express'
import { body, param } from 'express-validator'
import {
  addWishlistController,
  getWishlistController,
  removeWishlistController,
} from '../controllers/wishlistController.js'
import { authenticate, authorizeRoles } from '../middleware/auth.js'
import { validateRequest } from '../middleware/validateRequest.js'

const router = Router()

router.use(authenticate, authorizeRoles('customer'))
router.get('/', getWishlistController)
router.post(
  '/items',
  [body('productId').isMongoId()],
  validateRequest,
  addWishlistController,
)
router.delete(
  '/items/:productId',
  [param('productId').isMongoId()],
  validateRequest,
  removeWishlistController,
)

export default router
