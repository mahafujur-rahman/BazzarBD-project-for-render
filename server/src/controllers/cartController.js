import {
  addCartItem,
  clearCart,
  getCart,
  mergeCart,
  removeCartItem,
  updateCartItem,
} from '../services/cartService.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ApiResponse } from '../utils/ApiResponse.js'

export const getCartController = asyncHandler(async (req, res) =>
  ApiResponse.send(res, await getCart(req.user.id), 'Cart retrieved'),
)

export const addCartController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await addCartItem(req.user.id, req.body),
    'Cart item added',
    201,
  ),
)

export const updateCartController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await updateCartItem(req.user.id, req.params.itemId, req.body.quantity),
    'Cart item updated',
  ),
)

export const removeCartController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await removeCartItem(req.user.id, req.params.itemId),
    'Cart item removed',
  ),
)

export const clearCartController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await clearCart(req.user.id),
    'Cart cleared',
  ),
)

export const mergeCartController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await mergeCart(req.user.id, req.body.items, req.body.mergeId),
    'Cart merge completed',
  ),
)
