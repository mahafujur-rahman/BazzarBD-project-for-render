import mongoose from 'mongoose'

const inventoryMovementSchema = new mongoose.Schema(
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
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    type: {
      type: String,
      enum: ['reserve', 'release', 'commit', 'restock', 'adjustment'],
      required: true,
    },
    quantity: { type: Number, required: true, min: 1 },
    stockOnHandBefore: { type: Number, required: true, min: 0 },
    stockOnHandAfter: { type: Number, required: true, min: 0 },
    reservedQtyBefore: { type: Number, required: true, min: 0 },
    reservedQtyAfter: { type: Number, required: true, min: 0 },
    actor: { type: String, default: 'system' },
    note: String,
  },
  { timestamps: true },
)

inventoryMovementSchema.index(
  { order: 1, product: 1, variantId: 1, type: 1 },
  { unique: true, partialFilterExpression: { order: { $type: 'objectId' } } },
)

export default mongoose.model('InventoryMovement', inventoryMovementSchema)
