import { api } from '../api.js'
import {
  clearGuestCart,
  getGuestCartMergeId,
  loadGuestCart,
} from '../utils/cartStorage.js'

let guestMergePromise = null

export async function getCart() {
  const { data } = await api.get('/cart')
  return data.data
}

export async function addCartItem(payload) {
  const { data } = await api.post('/cart/items', payload)
  return data.data
}

export async function updateCartItem(itemId, quantity) {
  const { data } = await api.patch(`/cart/items/${itemId}`, { quantity })
  return data.data
}

export async function removeCartItem(itemId) {
  const { data } = await api.delete(`/cart/items/${itemId}`)
  return data.data
}

export async function clearCart() {
  const { data } = await api.delete('/cart')
  return data.data
}

export async function mergeCart(items, mergeId) {
  const { data } = await api.post('/cart/merge', { items, mergeId })
  return data.data
}

export async function mergeStoredGuestCart() {
  if (guestMergePromise) return guestMergePromise
  const items = loadGuestCart()
  if (!items.length) return null

  const mergeId = getGuestCartMergeId()
  guestMergePromise = mergeCart(items, mergeId).then((result) => {
    const currentItems = loadGuestCart()
    if (
      result.merged &&
      currentItems.length > 0 &&
      getGuestCartMergeId() === mergeId &&
      JSON.stringify(currentItems) === JSON.stringify(items)
    ) {
      clearGuestCart()
    }
    return result
  })

  try {
    return await guestMergePromise
  } finally {
    guestMergePromise = null
  }
}
