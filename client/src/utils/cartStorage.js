const STORAGE_KEY = 'bazaarbd_guest_cart'
const MERGE_ID_KEY = 'bazaarbd_guest_cart_merge_id'

function normalize(items) {
  const merged = new Map()
  for (const item of Array.isArray(items) ? items : []) {
    if (!item?.productId || !item?.variantId) continue
    const quantity = Number(item.quantity)
    if (!Number.isInteger(quantity) || quantity < 1) continue
    const key = `${item.productId}:${item.variantId}`
    merged.set(key, {
      productId: item.productId,
      variantId: item.variantId,
      quantity: (merged.get(key)?.quantity || 0) + quantity,
    })
  }
  return [...merged.values()]
}

export function loadGuestCart() {
  try {
    return normalize(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'))
  } catch {
    return []
  }
}

export function saveGuestCart(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalize(items)))
  localStorage.setItem(MERGE_ID_KEY, createMergeId())
}

function createMergeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (token) => {
    const value = Math.floor(Math.random() * 16)
    return (token === 'x' ? value : (value & 0x3) | 0x8).toString(16)
  })
}

export function getGuestCartMergeId() {
  let mergeId = localStorage.getItem(MERGE_ID_KEY)
  if (!mergeId) {
    mergeId = createMergeId()
    localStorage.setItem(MERGE_ID_KEY, mergeId)
  }
  return mergeId
}

export function clearGuestCart() {
  localStorage.removeItem(STORAGE_KEY)
  localStorage.removeItem(MERGE_ID_KEY)
}
