import mongoose from 'mongoose'
import Coupon from '../models/Coupon.js'
import CouponRedemption from '../models/CouponRedemption.js'
import { ApiError } from '../utils/ApiError.js'
import { normalizeBangladeshPhone } from '../utils/phone.js'
import { hashToken } from '../utils/tokenHash.js'
import { hashCouponIdentity } from '../utils/couponIdentityHash.js'

function normalizeCode(code) {
  return String(code || '').trim().toUpperCase()
}

export function createCouponService(dependencies = {}) {
  const CouponModel = dependencies.CouponModel || Coupon
  const RedemptionModel =
    dependencies.CouponRedemptionModel || CouponRedemption
  const mongooseInstance = dependencies.mongoose || mongoose
  const now = dependencies.now || (() => new Date())

  function calculateDiscount(coupon, subtotal) {
    if (coupon.discountType === 'percentage') {
      return Math.min(
        Math.round((subtotal * coupon.discountValue) / 100),
        coupon.maximumDiscount ?? subtotal,
      )
    }
    return Math.min(coupon.discountValue, subtotal)
  }

  async function validateCoupon({
    code,
    subtotal,
    userId,
    guestPhone,
    session,
  }) {
    if (!Number.isSafeInteger(subtotal) || subtotal < 0) {
      throw new ApiError(422, 'Subtotal must be a non-negative integer BDT amount')
    }
    const normalized = normalizeCode(code)
    let couponQuery = CouponModel.findOne({ code: normalized })
    if (session && couponQuery.session) couponQuery = couponQuery.session(session)
    const coupon = await couponQuery
    if (!coupon) throw new ApiError(422, 'Coupon code is invalid')
    if (coupon.status !== 'active') {
      throw new ApiError(422, 'Coupon is not active')
    }
    const currentTime = now()
    if (coupon.startsAt && coupon.startsAt > currentTime) {
      throw new ApiError(422, 'Coupon is not active yet')
    }
    if (coupon.expiresAt && coupon.expiresAt <= currentTime) {
      throw new ApiError(422, 'Coupon has expired')
    }
    if (subtotal < coupon.minimumOrderAmount) {
      throw new ApiError(422, 'Order amount is below coupon minimum')
    }
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      throw new ApiError(422, 'Coupon usage limit reached')
    }

    const identity = userId
      ? { user: userId }
      : guestPhone
        ? {
            guestIdentityHash: hashCouponIdentity(
              `guest:${normalizeBangladeshPhone(guestPhone)}`,
            ),
          }
        : null
    const legacyIdentity = guestPhone && !userId
      ? {
          guestIdentityHash: hashToken(normalizeBangladeshPhone(guestPhone)),
        }
      : null
    if (coupon.perUserLimit && !identity) {
      throw new ApiError(422, 'A Bangladesh phone number is required to validate this coupon')
    }
    if (coupon.perUserLimit && identity) {
      const countFilter = {
        coupon: coupon.id,
        status: { $in: ['pending', 'applied'] },
        ...(legacyIdentity
          ? { $or: [identity, legacyIdentity] }
          : identity),
      }
      let countQuery = RedemptionModel.countDocuments(countFilter)
      if (session && countQuery.session) countQuery = countQuery.session(session)
      const count = await countQuery
      if (count >= coupon.perUserLimit) {
        throw new ApiError(422, 'Coupon per-user limit reached')
      }
    }

    const discount = calculateDiscount(coupon, subtotal)
    return {
      code: coupon.code,
      discount,
      couponId: coupon.id,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      maximumDiscount: coupon.maximumDiscount,
    }
  }

  async function redeemCoupon({
    couponId,
    orderId,
    userId,
    guestPhone,
    discountAmount,
    subtotal,
    discountType,
    discountValue,
    maximumDiscount,
    session,
  }) {
    const redemption = await RedemptionModel.findOne({
      coupon: couponId,
      order: orderId,
    }).session(session)
    if (redemption) return redemption

    const identity = userId
      ? { user: userId }
      : guestPhone
        ? {
            guestIdentityHash: hashCouponIdentity(
              `guest:${normalizeBangladeshPhone(guestPhone)}`,
            ),
          }
        : {}
    const normalizedGuestPhone = guestPhone
      ? normalizeBangladeshPhone(guestPhone)
      : null
    const identityHash = userId
      ? hashCouponIdentity(`user:${userId}`)
      : guestPhone
        ? hashCouponIdentity(`guest:${normalizedGuestPhone}`)
        : null
    const legacyIdentityHash = userId
      ? hashToken(String(userId))
      : normalizedGuestPhone
        ? hashToken(normalizedGuestPhone)
        : null

    const [created] = await RedemptionModel.create(
      [
        {
          coupon: couponId,
          order: orderId,
          ...identity,
          identityHash,
          discountAmount,
          status: 'pending',
        },
      ],
      { session },
    )
    const consumed = await CouponModel.updateOne(
      {
        _id: couponId,
        status: 'active',
        discountType,
        discountValue,
        minimumOrderAmount: { $lte: subtotal },
        ...(maximumDiscount === null || maximumDiscount === undefined
          ? { $or: [{ maximumDiscount: null }, { maximumDiscount: { $exists: false } }] }
          : { maximumDiscount }),
        $and: [
          { $or: [{ startsAt: null }, { startsAt: { $exists: false } }, { startsAt: { $lte: now() } }] },
          { $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gt: now() } }] },
        ],
        $expr: {
          $and: [
            {
              $or: [
                { $eq: ['$usageLimit', null] },
                { $lt: ['$usedCount', '$usageLimit'] },
              ],
            },
            {
              $or: [
                { $eq: ['$perUserLimit', null] },
                {
                  $lt: [
                    {
                      $max: [
                        { $ifNull: [`$perUserUsage.${identityHash}`, 0] },
                        legacyIdentityHash
                          ? { $ifNull: [`$perUserUsage.${legacyIdentityHash}`, 0] }
                          : 0,
                      ],
                    },
                    '$perUserLimit',
                  ],
                },
              ],
            },
          ],
        },
      },
      [
        {
          $set: {
            usedCount: { $add: ['$usedCount', 1] },
            ...(identityHash
              ? {
                  [`perUserUsage.${identityHash}`]: {
                    $add: [
                      {
                        $max: [
                          { $ifNull: [`$perUserUsage.${identityHash}`, 0] },
                          legacyIdentityHash
                            ? { $ifNull: [`$perUserUsage.${legacyIdentityHash}`, 0] }
                            : 0,
                        ],
                      },
                      1,
                    ],
                  },
                }
              : {}),
          },
        },
      ],
      { session },
    )
    if (consumed.modifiedCount !== 1) {
      throw new ApiError(409, 'Coupon usage limit reached')
    }
    return created
  }

  async function applyRedemption(orderId, session) {
    await RedemptionModel.updateOne(
      { order: orderId, status: 'pending' },
      { $set: { status: 'applied' } },
      session ? { session } : undefined,
    )
  }

  async function releaseRedemption(orderId, existingSession) {
    async function releaseWithin(session) {
      let redemptionQuery = RedemptionModel.find({
        order: orderId,
        status: { $in: ['pending', 'applied'] },
      })
      if (redemptionQuery.select) redemptionQuery = redemptionQuery.select('+identityHash')
      const redemptions = await redemptionQuery.session(session)
      for (const redemption of redemptions) {
        const released = await RedemptionModel.updateOne(
          { _id: redemption.id, status: { $in: ['pending', 'applied'] } },
          { $set: { status: 'released' } },
          { session },
        )
        if (released.modifiedCount !== 1) continue

        const identityHash = redemption.identityHash || (redemption.user
          ? hashCouponIdentity(`user:${redemption.user.toString()}`)
          : redemption.guestIdentityHash)
        const usageUpdate = await CouponModel.updateOne(
          {
            _id: redemption.coupon,
            usedCount: { $gt: 0 },
            ...(identityHash
              ? { [`perUserUsage.${identityHash}`]: { $gt: 0 } }
              : {}),
          },
          {
            $inc: {
              usedCount: -1,
              ...(identityHash
                ? { [`perUserUsage.${identityHash}`]: -1 }
                : {}),
            },
          },
          { session },
        )
        if (usageUpdate.modifiedCount !== 1) {
          throw new ApiError(409, 'Coupon redemption usage is inconsistent')
        }
      }
    }

    if (existingSession) return releaseWithin(existingSession)
    const session = await mongooseInstance.startSession()
    try {
      await session.withTransaction(() => releaseWithin(session))
    } finally {
      await session.endSession()
    }
  }

  async function createCoupon(payload) {
    const clean = normalizeCouponPayload(payload, true)
    try {
      return await CouponModel.create({ ...clean, status: clean.status || 'active' })
    } catch (error) {
      if (error?.code === 11000) throw new ApiError(409, 'Coupon code already exists')
      throw error
    }
  }

  async function updateCoupon(couponId, payload) {
    const coupon = await CouponModel.findById(couponId)
    if (!coupon) throw new ApiError(404, 'Coupon not found')
    const clean = normalizeCouponPayload(payload, false)
    Object.assign(coupon, clean)
    if (coupon.usageLimit !== null && coupon.usageLimit !== undefined && coupon.usageLimit < coupon.usedCount) {
      throw new ApiError(422, 'Usage limit cannot be below existing redemptions')
    }
    if (coupon.startsAt && coupon.expiresAt && coupon.expiresAt <= coupon.startsAt) {
      throw new ApiError(422, 'Coupon expiry must be after its start date')
    }
    try {
      await coupon.save()
    } catch (error) {
      if (error?.code === 11000) throw new ApiError(409, 'Coupon code already exists')
      throw error
    }
    return coupon
  }

  async function archiveCoupon(couponId) {
    const coupon = await CouponModel.findById(couponId)
    if (!coupon) throw new ApiError(404, 'Coupon not found')
    coupon.status = 'archived'
    await coupon.save()
    return coupon
  }

  async function listCoupons() {
    return CouponModel.find({ status: { $ne: 'archived' } })
      .select('-perUserUsage')
      .sort({ createdAt: -1 })
      .lean()
  }

  function normalizeCouponPayload(payload, creating) {
    const allowed = [
      'code', 'description', 'discountType', 'discountValue',
      'minimumOrderAmount', 'maximumDiscount', 'usageLimit', 'perUserLimit',
      'startsAt', 'expiresAt', 'status',
    ]
    const clean = Object.fromEntries(
      allowed.filter((key) => Object.hasOwn(payload, key)).map((key) => [key, payload[key]]),
    )
    if (clean.code !== undefined) clean.code = normalizeCode(clean.code)
    if (creating && !clean.code) throw new ApiError(422, 'Coupon code is required')
    if (clean.discountValue !== undefined && (!Number.isSafeInteger(Number(clean.discountValue)) || Number(clean.discountValue) <= 0)) {
      throw new ApiError(422, 'Discount value must be a positive integer BDT amount')
    }
    for (const key of ['minimumOrderAmount', 'maximumDiscount']) {
      if (clean[key] !== undefined && clean[key] !== null && (!Number.isSafeInteger(Number(clean[key])) || Number(clean[key]) < 0)) {
        throw new ApiError(422, `${key} must be a non-negative integer BDT amount`)
      }
    }
    for (const key of ['usageLimit', 'perUserLimit']) {
      if (clean[key] !== undefined && clean[key] !== null && (!Number.isSafeInteger(Number(clean[key])) || Number(clean[key]) < 1)) {
        throw new ApiError(422, `${key} must be a positive integer`)
      }
    }
    for (const key of ['discountValue', 'minimumOrderAmount', 'maximumDiscount', 'usageLimit', 'perUserLimit']) {
      if (clean[key] !== undefined && clean[key] !== null) clean[key] = Number(clean[key])
    }
    if (clean.discountType === 'percentage' && clean.discountValue !== undefined && clean.discountValue > 100) {
      throw new ApiError(422, 'Percentage discount cannot exceed 100')
    }
    for (const key of ['startsAt', 'expiresAt']) {
      if (clean[key] !== undefined && clean[key] !== null) {
        const date = new Date(clean[key])
        if (!Number.isFinite(date.getTime())) throw new ApiError(422, `${key} must be a valid date`)
        clean[key] = date
      }
    }
    const startsAt = clean.startsAt ?? (creating ? null : undefined)
    const expiresAt = clean.expiresAt ?? (creating ? null : undefined)
    if (startsAt && expiresAt && expiresAt <= startsAt) {
      throw new ApiError(422, 'Coupon expiry must be after its start date')
    }
    if (clean.code !== undefined && !/^[A-Z0-9_-]{2,50}$/.test(clean.code)) {
      throw new ApiError(422, 'Coupon code must contain 2–50 letters, numbers, hyphens or underscores')
    }
    return clean
  }

  return {
    validateCoupon,
    redeemCoupon,
    applyRedemption,
    releaseRedemption,
    createCoupon,
    updateCoupon,
    archiveCoupon,
    listCoupons,
  }
}

const couponService = createCouponService()

export const validateCoupon = couponService.validateCoupon
export const redeemCoupon = couponService.redeemCoupon
export const applyRedemption = couponService.applyRedemption
export const releaseRedemption = couponService.releaseRedemption
export const createCoupon = couponService.createCoupon
export const updateCoupon = couponService.updateCoupon
export const archiveCoupon = couponService.archiveCoupon
export const listCoupons = couponService.listCoupons
