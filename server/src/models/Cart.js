import mongoose from 'mongoose'

const cartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least one'],
      validate: Number.isInteger,
    },
  },
  { timestamps: true },
)

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      unique: true,
      required: true,
    },
    items: { type: [cartItemSchema], default: [] },
    mergeKeys: { type: [String], default: [] },
  },
  { timestamps: true },
)

cartSchema.pre('validate', function validateUniqueVariants() {
  const keys = this.items.map(
    (item) => `${item.product}:${item.variantId}`,
  )
  if (new Set(keys).size !== keys.length) {
    this.invalidate('items', 'A variant can appear only once in a cart')
  }
})

export default mongoose.model('Cart', cartSchema)
