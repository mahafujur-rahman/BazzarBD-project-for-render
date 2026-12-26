import mongoose from 'mongoose'

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    description: { type: String, trim: true, default: '' },
    discountType: {
      type: String,
      enum: ['fixed', 'percentage'],
      required: true,
    },
    discountValue: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },
    minimumOrderAmount: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },
    maximumDiscount: {
      type: Number,
      default: null,
      min: 0,
      validate: (value) => value === null || Number.isSafeInteger(value),
    },
    usageLimit: {
      type: Number,
      default: null,
      min: 1,
      validate: (value) => value === null || Number.isSafeInteger(value),
    },
    usedCount: {
      type: Number,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },
    perUserLimit: {
      type: Number,
      default: null,
      min: 1,
      validate: (value) => value === null || Number.isSafeInteger(value),
    },
    perUserUsage: {
      type: Map,
      of: Number,
      default: {},
    },
    startsAt: Date,
    expiresAt: Date,
    status: {
      type: String,
      enum: ['active', 'inactive', 'archived'],
      default: 'active',
      required: true,
    },
  },
  { timestamps: true },
)

couponSchema.pre('validate', function validateDiscount() {
  if (
    this.discountType === 'percentage' &&
    this.discountValue > 100
  ) {
    this.invalidate(
      'discountValue',
      'Percentage discount cannot exceed 100',
    )
  }
  if (this.startsAt && this.expiresAt && this.expiresAt <= this.startsAt) {
    this.invalidate('expiresAt', 'Expiry must be after the start date')
  }
})

export default mongoose.model('Coupon', couponSchema)
