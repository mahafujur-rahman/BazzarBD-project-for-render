import mongoose from 'mongoose'

const attributeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
  },
  { _id: false },
)

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    alt: { type: String, trim: true, default: '' },
    isPrimary: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
)

const variantSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    attributes: { type: [attributeSchema], default: [] },
    price: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => Number.isInteger(value) && value > 0,
        message: 'Price must be a positive integer BDT amount',
      },
    },
    compareAtPrice: {
      type: Number,
      validate: {
        validator: (value) =>
          value === undefined || (Number.isInteger(value) && value > 0),
        message: 'Compare-at price must be a positive integer BDT amount',
      },
    },
    stockOnHand: {
      type: Number,
      required: true,
      min: [0, 'Stock cannot be negative'],
      validate: Number.isInteger,
    },
    reservedQty: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Reserved quantity cannot be negative'],
      validate: Number.isInteger,
    },
    lowStockThreshold: {
      type: Number,
      default: 0,
      min: [0, 'Low-stock threshold cannot be negative'],
      validate: Number.isInteger,
    },
    isActive: { type: Boolean, default: true },
  },
  { _id: true },
)

variantSchema.pre('validate', function validateReservation() {
  if (this.reservedQty > this.stockOnHand) {
    this.invalidate(
      'reservedQty',
      'Reserved quantity cannot exceed stock on hand',
    )
  }
})

const seoSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    keywords: [{ type: String, trim: true }],
  },
  { _id: false },
)

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: { type: String, required: true, trim: true },
    shortDescription: { type: String, trim: true, default: '' },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    brand: { type: String, trim: true, default: '' },
    images: { type: [imageSchema], default: [] },
    variants: {
      type: [variantSchema],
      validate: [
        (value) => value.length > 0,
        'At least one variant is required',
      ],
    },
    status: {
      type: String,
      enum: ['draft', 'active', 'archived'],
      default: 'draft',
      required: true,
    },
    isFeatured: { type: Boolean, default: false },
    rating: {
      average: { type: Number, default: 0, min: 0, max: 5 },
      count: { type: Number, default: 0, min: 0 },
      distribution: {
        type: [Number],
        default: [0, 0, 0, 0, 0],
      },
    },
    seo: { type: seoSchema, default: () => ({}) },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

productSchema.index({ name: 'text', description: 'text', shortDescription: 'text' })
productSchema.index({ 'variants.sku': 1 }, { unique: true })
productSchema.index({ status: 1, category: 1, isFeatured: 1 })
productSchema.index({ 'images.publicId': 1 })

productSchema.virtual('isActive').get(function isActive() {
  return this.status === 'active'
})

export default mongoose.model('Product', productSchema)
