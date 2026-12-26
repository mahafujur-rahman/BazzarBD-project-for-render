import { api } from '../api.js'

export async function getWishlist() {
  const { data } = await api.get('/wishlist')
  return data.data
}

export async function addWishlistItem(productId) {
  const { data } = await api.post('/wishlist/items', { productId })
  return data.data
}

export async function removeWishlistItem(productId) {
  const { data } = await api.delete(`/wishlist/items/${productId}`)
  return data.data
}
