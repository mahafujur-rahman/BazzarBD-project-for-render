import {
  createReview,
  listAdminReviews,
  listPublicReviews,
  listUserReviews,
  moderateReview,
} from '../services/reviewService.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ApiResponse } from '../utils/ApiResponse.js'

export const publicReviewsController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await listPublicReviews(req.params.productId),
    'Reviews retrieved',
  ),
)

export const createReviewController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await createReview(req.user.id, req.body),
    'Review submitted',
    201,
  ),
)

export const userReviewsController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await listUserReviews(req.user.id),
    'User reviews retrieved',
  ),
)

export const adminReviewsController = asyncHandler(async (_req, res) =>
  ApiResponse.send(
    res,
    await listAdminReviews(),
    'Admin reviews retrieved',
  ),
)

export const moderateReviewController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await moderateReview(
      req.params.id,
      req.body.status,
      req.user.id,
      req.body.moderationNote,
    ),
    'Review moderation updated',
  ),
)
