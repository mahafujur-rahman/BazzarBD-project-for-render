import {
  addWishlistItem,
  getWishlist,
  removeWishlistItem,
} from '../services/wishlistService.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ApiResponse } from '../utils/ApiResponse.js'

export const getWishlistController = asyncHandler(async (req, res) =>
  ApiResponse.send(res, await getWishlist(req.user.id), 'Wishlist retrieved'),
)

export const addWishlistController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await addWishlistItem(req.user.id, req.body.productId),
    'Wishlist item added',
    201,
  ),
)

export const removeWishlistController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await removeWishlistItem(req.user.id, req.params.productId),
    'Wishlist item removed',
  ),
)
