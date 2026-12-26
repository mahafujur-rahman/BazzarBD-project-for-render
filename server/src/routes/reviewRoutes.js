import { Router } from 'express'
import { body, param } from 'express-validator'
import {
  createReviewController,
  publicReviewsController,
  userReviewsController,
} from '../controllers/reviewController.js'
import { authenticate, authorizeRoles } from '../middleware/auth.js'
import { validateRequest } from '../middleware/validateRequest.js'

const router = Router()

router.get(
  '/products/:productId/reviews',
  [param('productId').isMongoId()],
  validateRequest,
  publicReviewsController,
)
router.post(
  '/reviews',
  authenticate,
  authorizeRoles('customer'),
  [
    body('productId').isMongoId(),
    body('orderId').isMongoId(),
    body('rating').isInt({ min: 1, max: 5 }),
    body('title').optional().isString().trim().isLength({ max: 150 }),
    body('comment').isString().trim().isLength({ min: 3, max: 5000 }),
  ],
  validateRequest,
  createReviewController,
)
router.get(
  '/users/me/reviews',
  authenticate,
  authorizeRoles('customer'),
  userReviewsController,
)

export default router
