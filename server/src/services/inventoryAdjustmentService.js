import mongoose from 'mongoose'
import Product from '../models/Product.js'
import InventoryMovement from '../models/InventoryMovement.js'
import { ApiError } from '../utils/ApiError.js'

export function createInventoryAdjustmentService({
  ProductModel = Product,
  MovementModel = InventoryMovement,
  mongooseInstance = mongoose,
} = {}) {
  return async function adjustInventory({
    productId,
    variantId,
    quantity,
    reason,
    actorId,
  }) {
    const delta = Number(quantity)
    if (!Number.isInteger(delta)) {
      throw new ApiError(422, 'Adjustment quantity must be an integer')
    }
    if (!String(reason || '').trim()) {
      throw new ApiError(422, 'Adjustment reason is required')
    }

    const session = await mongooseInstance.startSession()
    try {
      let result
      await session.withTransaction(async () => {
        const product = await ProductModel.findById(productId).session(session)
        if (!product || product.deletedAt) {
          throw new ApiError(404, 'Product not found')
        }
        const variant = product.variants.id(variantId)
        if (!variant) throw new ApiError(404, 'Variant not found')

        const before = variant.stockOnHand
        const reserved = variant.reservedQty
        const setToZero = delta === 0
        const effectiveDelta = setToZero ? -before : delta
        const after = before + effectiveDelta
        if (after < reserved) {
          throw new ApiError(422, 'Stock cannot be below reserved quantity')
        }

        const stockFilter = {
          _id: productId,
          variants: {
            $elemMatch: {
              _id: variantId,
              stockOnHand: effectiveDelta < 0
                ? { $gte: -effectiveDelta + reserved }
                : { $gte: 0 },
              reservedQty: reserved,
            },
          },
        }
        const update = await ProductModel.updateOne(
          stockFilter,
          { $inc: { 'variants.$.stockOnHand': effectiveDelta } },
          { session },
        )
        if (update.modifiedCount !== 1) {
          throw new ApiError(409, 'Inventory changed; reload and retry')
        }

        if (effectiveDelta === 0) {
          result = {
            productId,
            variantId,
            stockOnHand: before,
            reservedQty: reserved,
            available: before - reserved,
          }
          return
        }

        await MovementModel.create(
          [
            {
              product: productId,
              variantId,
              type: 'adjustment',
              quantity: Math.abs(effectiveDelta),
              stockOnHandBefore: before,
              stockOnHandAfter: after,
              reservedQtyBefore: reserved,
              reservedQtyAfter: reserved,
              actor: actorId,
              note: String(reason).trim(),
            },
          ],
          { session },
        )
        result = {
          productId,
          variantId,
          stockOnHand: after,
          reservedQty: reserved,
          available: after - reserved,
        }
      })
      return result
    } finally {
      await session.endSession()
    }
  }
}

export const adjustInventory = createInventoryAdjustmentService()
