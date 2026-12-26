import mongoose from 'mongoose'

const couponRedemptionSchema = new mongoose.Schema(
  {
    coupon: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Coupon',
      required: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    guestIdentityHash: { type: String, default: null },
    identityHash: { type: String, default: null, select: false },
    discountAmount: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },
    status: {
      type: String,
      enum: ['pending', 'applied', 'released'],
      default: 'pending',
      required: true,
    },
  },
  { timestamps: true },
)

couponRedemptionSchema.index(
  { coupon: 1, order: 1 },
  { unique: true },
)
couponRedemptionSchema.index({ coupon: 1, user: 1, status: 1 })
couponRedemptionSchema.index({
  coupon: 1,
  guestIdentityHash: 1,
  status: 1,
})
couponRedemptionSchema.index({ coupon: 1, identityHash: 1, status: 1 })

export default mongoose.model('CouponRedemption', couponRedemptionSchema)
