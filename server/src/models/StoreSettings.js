import mongoose from 'mongoose'

const storeSettingsSchema = new mongoose.Schema(
  {
    storeName: { type: String, required: true, default: 'BazaarBD' },
    contactEmail: String,
    contactPhone: String,
    logoUrl: String,
    minimumOrderAmount: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 5, min: 0 },
    deliveryFee: { type: Number, default: 60, min: 0 },
    deliveryDaysMin: { type: Number, default: 2, min: 1 },
    deliveryDaysMax: {
      type: Number,
      default: 3,
      min: 1,
      validate: {
        validator(value) {
          return value >= this.deliveryDaysMin
        },
        message: 'Maximum delivery days cannot be less than minimum delivery days',
      },
    },
    enabledPaymentMethods: {
      type: [String],
      enum: ['cod', 'sslcommerz'],
      default: ['cod', 'sslcommerz'],
    },
    seo: {
      title: String,
      description: String,
      keywords: [String],
    },
    socialLinks: {
      facebook: String,
      instagram: String,
      youtube: String,
    },
  },
  { timestamps: true },
)

export default mongoose.model('StoreSettings', storeSettingsSchema)
