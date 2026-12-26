import mongoose from 'mongoose'

const wishlistSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    products: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Product',
          required: true,
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
)

wishlistSchema.pre('validate', function validateUniqueProducts() {
  const values = this.products.map((product) => product.toString())
  if (new Set(values).size !== values.length) {
    this.invalidate('products', 'A product can appear only once')
  }
})

export default mongoose.model('Wishlist', wishlistSchema)
