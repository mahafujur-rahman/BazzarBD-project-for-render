import {
  archiveCoupon,
  createCoupon,
  listCoupons,
  updateCoupon,
  validateCoupon,
} from '../services/couponService.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ApiResponse } from '../utils/ApiResponse.js'

export const validateCouponController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await validateCoupon({
      ...req.body,
      userId: req.user?.id,
    }),
    'Coupon validated',
  ),
)

export const listCouponsController = asyncHandler(async (_req, res) =>
  ApiResponse.send(res, await listCoupons(), 'Coupons retrieved'),
)

export const createCouponController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await createCoupon(req.body),
    'Coupon created',
    201,
  ),
)

export const updateCouponController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await updateCoupon(req.params.id, req.body),
    'Coupon updated',
  ),
)

export const archiveCouponController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await archiveCoupon(req.params.id),
    'Coupon archived',
  ),
)
