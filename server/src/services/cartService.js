import mongoose from 'mongoose'
import { createHash } from 'node:crypto'
import Cart from '../models/Cart.js'
import Product from '../models/Product.js'
import { ApiError } from '../utils/ApiError.js'

function itemKey(productId, variantId) {
  return `${productId}:${variantId}`
}

function toId(value) {
  return value?.toString()
}

function deriveLegacyMergeId(items) {
  const normalized = [...items]
    .map(({ productId, variantId, quantity }) => ({
      productId: toId(productId),
      variantId: toId(variantId),
      quantity: Number(quantity),
    }))
    .sort((left, right) =>
      `${left.productId}:${left.variantId}`.localeCompare(
        `${right.productId}:${right.variantId}`,
      ),
    )
  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex')
}

export function createCartService(dependencies = {}) {
  const CartModel = dependencies.CartModel || Cart
  const ProductModel = dependencies.ProductModel || Product
  const mongooseInstance = dependencies.mongoose || mongoose

  async function validateItem(productId, variantId, quantity) {
    const product = await ProductModel.findById(productId)
    if (
      !product ||
      product.deletedAt ||
      product.status !== 'active'
    ) {
      throw new ApiError(404, 'Product is unavailable')
    }

    const variant = product.variants.find(
      (entry) => toId(entry._id) === toId(variantId),
    )
    if (!variant || !variant.isActive) {
      throw new ApiError(404, 'Product variant is unavailable')
    }

    const available = variant.stockOnHand - variant.reservedQty
    if (quantity > available) {
      throw new ApiError(422, 'Requested quantity exceeds available stock')
    }

    return { product, variant, available }
  }

  async function hydrateCart(cart) {
    if (!cart) return { items: [] }
    return CartModel.findById(cart.id || cart._id)
      .populate(
        'items.product',
        'name slug images variants status deletedAt',
      )
      .lean()
  }

  async function getCart(userId) {
    const cart = await CartModel.findOne({ user: userId })
    if (!cart) return { user: userId, items: [] }
    return hydrateCart(cart)
  }

  async function addCartItem(userId, payload) {
    const { product, variant } = await validateItem(
      payload.productId,
      payload.variantId,
      payload.quantity,
    )
    let cart = await CartModel.findOne({ user: userId })
    if (!cart) {
      cart = await CartModel.create({ user: userId, items: [] })
    }

    const existing = cart.items.find(
      (item) =>
        toId(item.product) === payload.productId &&
        toId(item.variantId) === payload.variantId,
    )

    if (existing) {
      const nextQuantity = existing.quantity + payload.quantity
      await validateItem(
        payload.productId,
        payload.variantId,
        nextQuantity,
      )
      existing.quantity = nextQuantity
    } else {
      cart.items.push({
        product: product.id || product._id,
        variantId: variant.id || variant._id,
        quantity: payload.quantity,
      })
    }

    await cart.save()
    return getCart(userId)
  }

  async function updateCartItem(userId, itemId, quantity) {
    const cart = await CartModel.findOne({ user: userId })
    if (!cart) throw new ApiError(404, 'Cart not found')
    const item = cart.items.id(itemId)
    if (!item) throw new ApiError(404, 'Cart item not found')

    await validateItem(item.product, item.variantId, quantity)
    item.quantity = quantity
    await cart.save()
    return getCart(userId)
  }

  async function removeCartItem(userId, itemId) {
    const cart = await CartModel.findOne({ user: userId })
    if (!cart) throw new ApiError(404, 'Cart not found')
    const item = cart.items.id(itemId)
    if (!item) throw new ApiError(404, 'Cart item not found')

    cart.items.pull(itemId)
    await cart.save()
    return getCart(userId)
  }

  async function clearCart(userId) {
    const cart = await CartModel.findOne({ user: userId })
    if (!cart) return { user: userId, items: [] }
    cart.items = []
    await cart.save()
    return getCart(userId)
  }

  async function mergeCart(userId, guestItems, mergeId) {
    if (!Array.isArray(guestItems) || guestItems.length === 0) {
      return getCart(userId)
    }
    const effectiveMergeId = mergeId || deriveLegacyMergeId(guestItems)

    const session = await mongooseInstance.startSession()
    try {
      let result
      await session.withTransaction(async () => {
        let cart = await CartModel.findOne({ user: userId }).session(session)
        if (!cart) {
          cart = await CartModel.create(
            [{ user: userId, items: [] }],
            { session },
          ).then((items) => items[0])
        }

        const merged = new Map(
          cart.items.map((item) => [
            itemKey(item.product, item.variantId),
            item,
          ]),
        )
        const errors = []
        const requestedByKey = new Map()
        for (const guestItem of guestItems) {
          const key = itemKey(guestItem.productId, guestItem.variantId)
          requestedByKey.set(
            key,
            (requestedByKey.get(key) || 0) + guestItem.quantity,
          )
        }
        cart.mergeKeys ||= []

        for (const [key, requestedQuantity] of requestedByKey) {
          const [productId, variantId] = key.split(':')
          const requestKey = `${effectiveMergeId}:${key}`
          if (cart.mergeKeys.includes(requestKey)) {
            continue
          }
          try {
            const existing = merged.get(key)
            const desired =
              (existing?.quantity || 0) + requestedQuantity
            const { product, variant } = await validateItem(
              productId,
              variantId,
              desired,
            )

            if (existing) {
              existing.quantity = desired
            } else {
              const item = {
                product: product.id || product._id,
                variantId: variant.id || variant._id,
                quantity: desired,
              }
              cart.items.push(item)
              merged.set(key, cart.items[cart.items.length - 1])
            }
            cart.mergeKeys.push(requestKey)
          } catch (error) {
            errors.push({
              productId,
              variantId,
              message: error.message,
            })
          }
        }

        await cart.save({ session })
        result = {
          cart: await hydrateCart(cart),
          errors,
          merged: errors.length === 0,
        }
      })
      return result
    } finally {
      await session.endSession()
    }
  }

  return {
    getCart,
    addCartItem,
    updateCartItem,
    removeCartItem,
    clearCart,
    mergeCart,
  }
}

const cartService = createCartService()

export const getCart = cartService.getCart
export const addCartItem = cartService.addCartItem
export const updateCartItem = cartService.updateCartItem
export const removeCartItem = cartService.removeCartItem
export const clearCart = cartService.clearCart
export const mergeCart = cartService.mergeCart
