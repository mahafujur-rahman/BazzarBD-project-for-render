import mongoose from 'mongoose'
import Review from '../models/Review.js'
import Order from '../models/Order.js'
import Product from '../models/Product.js'
import { ApiError } from '../utils/ApiError.js'

export function createReviewService(dependencies = {}) {
  const ReviewModel = dependencies.ReviewModel || Review
  const OrderModel = dependencies.OrderModel || Order
  const ProductModel = dependencies.ProductModel || Product
  const mongooseInstance = dependencies.mongoose || mongoose

  async function recomputeProductRating(productId, session) {
    const result = await ReviewModel.aggregate([
      {
        $match: {
          product: new mongooseInstance.Types.ObjectId(productId),
          status: 'approved',
        },
      },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          average: { $avg: '$rating' },
          distribution: {
            $push: '$rating',
          },
        },
      },
    ]).session(session)

    const count = result[0]?.count || 0
    const average = result[0]?.average || 0
    const distribution = [0, 0, 0, 0, 0]
    for (const rating of result[0]?.distribution || []) {
      distribution[rating - 1] += 1
    }

    await ProductModel.updateOne(
      { _id: productId },
      {
        $set: {
          rating: {
            average: Math.round(average * 100) / 100,
            count,
            distribution,
          },
        },
      },
      { session },
    )
  }

  async function createReview(userId, payload) {
    const order = await OrderModel.findOne({
      _id: payload.orderId,
      user: userId,
    })
    if (!order || !['delivered', 'completed'].includes(order.orderStatus)) {
      throw new ApiError(403, 'Reviews are available after your order is delivered')
    }

    const prepaidOrderPaid = order.paymentMethod === 'sslcommerz' &&
      order.paymentStatus === 'paid'
    const codPaymentCollected = order.paymentMethod === 'cod' &&
      order.paymentStatus === 'paid' &&
      Boolean(order.cashCollection?.collectedAt)
    if (!prepaidOrderPaid && !codPaymentCollected) {
      throw new ApiError(
        403,
        'Order payment must be confirmed before submitting a review',
      )
    }

    const item = order.items.find(
      (entry) => entry.product?.toString().toLowerCase() ===
        payload.productId.toLowerCase(),
    )
    if (!item) {
      throw new ApiError(422, 'Product is not in this delivered order')
    }

    const existing = await ReviewModel.findOne({
      product: payload.productId,
      user: userId,
      order: order.id || order._id,
    })
    if (existing) {
      throw new ApiError(409, 'A review already exists for this product in this order')
    }

    try {
      return await ReviewModel.create({
        product: payload.productId,
        user: userId,
        order: order.id,
        rating: payload.rating,
        title: payload.title || '',
        comment: payload.comment,
        status: 'pending',
        verifiedPurchase: true,
      })
    } catch (error) {
      if (error?.code === 11000) {
        throw new ApiError(409, 'A review already exists for this product in this order')
      }
      throw error
    }
  }

  async function listPublicReviews(productId) {
    return ReviewModel.find({
      product: productId,
      status: 'approved',
    })
      .populate('user', 'name')
      .select('product user rating title comment verifiedPurchase createdAt')
      .sort({ createdAt: -1 })
      .lean()
  }

  async function listUserReviews(userId) {
    return ReviewModel.find({ user: userId })
      .populate('product', 'name slug')
      .select('product order rating title comment status verifiedPurchase createdAt moderatedAt')
      .sort({ createdAt: -1 })
      .lean()
  }

  async function listAdminReviews() {
    return ReviewModel.find()
      .populate('user', 'name email')
      .populate('product', 'name slug')
      .sort({ createdAt: -1 })
      .lean()
  }

  async function moderateReview(reviewId, status, actorId, moderationNote) {
    const session = await mongooseInstance.startSession()
    try {
      let review
      await session.withTransaction(async () => {
        const current = await ReviewModel.findById(reviewId).session(session)
        if (!current) throw new ApiError(404, 'Review not found')
        const statusChanged = current.status !== status
        current.status = status
        current.moderationNote = moderationNote || ''
        current.moderatedBy = actorId
        current.moderatedAt = new Date()
        await current.save({ session })
        if (statusChanged) {
          await recomputeProductRating(current.product, session)
        }
        review = current
      })
      return review
    } finally {
      await session.endSession()
    }
  }

  return {
    createReview,
    listPublicReviews,
    listUserReviews,
    listAdminReviews,
    moderateReview,
  }
}

const reviewService = createReviewService()

export const createReview = reviewService.createReview
export const listPublicReviews = reviewService.listPublicReviews
export const listUserReviews = reviewService.listUserReviews
export const listAdminReviews = reviewService.listAdminReviews
export const moderateReview = reviewService.moderateReview
