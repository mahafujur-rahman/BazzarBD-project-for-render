import Wishlist from '../models/Wishlist.js'
import Product from '../models/Product.js'
import { ApiError } from '../utils/ApiError.js'

export function createWishlistService(dependencies = {}) {
  const WishlistModel = dependencies.WishlistModel || Wishlist
  const ProductModel = dependencies.ProductModel || Product

  async function getWishlist(userId) {
    const wishlist = await WishlistModel.findOne({ user: userId }).populate(
      'products',
      'name slug images variants status deletedAt',
    )
    return wishlist || { user: userId, products: [] }
  }

  async function addWishlistItem(userId, productId) {
    const product = await ProductModel.findById(productId)
    if (
      !product ||
      product.deletedAt ||
      product.status !== 'active'
    ) {
      throw new ApiError(404, 'Product is unavailable')
    }

    let wishlist = await WishlistModel.findOne({ user: userId })
    if (!wishlist) {
      wishlist = await WishlistModel.create({ user: userId, products: [] })
    }

    if (
      wishlist.products.some(
        (entry) => entry.toString() === productId,
      )
    ) {
      return getWishlist(userId)
    }

    wishlist.products.push(product.id || product._id)
    await wishlist.save()
    return getWishlist(userId)
  }

  async function removeWishlistItem(userId, productId) {
    const wishlist = await WishlistModel.findOne({ user: userId })
    if (!wishlist) throw new ApiError(404, 'Wishlist not found')

    wishlist.products = wishlist.products.filter(
      (entry) => entry.toString() !== productId,
    )
    await wishlist.save()
    return getWishlist(userId)
  }

  return { getWishlist, addWishlistItem, removeWishlistItem }
}

const wishlistService = createWishlistService()

export const getWishlist = wishlistService.getWishlist
export const addWishlistItem = wishlistService.addWishlistItem
export const removeWishlistItem = wishlistService.removeWishlistItem
