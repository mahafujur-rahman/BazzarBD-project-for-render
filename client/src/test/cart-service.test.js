import { beforeEach, describe, expect, test, vi } from 'vitest'
import {
  clearGuestCart,
  loadGuestCart,
  saveGuestCart,
} from '../utils/cartStorage.js'

vi.mock('../api.js', () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}))

import { api } from '../api.js'
import { mergeStoredGuestCart } from '../services/cartService.js'

describe('guest cart merge service', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  test('clears guest data only after a successful merge', async () => {
    saveGuestCart([
      { productId: 'p1', variantId: 'v1', quantity: 2 },
    ])
    api.post.mockResolvedValueOnce({
      data: { data: { merged: false, errors: [{ productId: 'p1' }] } },
    })

    const partial = await mergeStoredGuestCart()
    expect(partial.merged).toBe(false)
    expect(loadGuestCart()).toEqual([
      { productId: 'p1', variantId: 'v1', quantity: 2 },
    ])

    api.post.mockResolvedValueOnce({
      data: { data: { merged: true, cart: { items: [] } } },
    })
    await mergeStoredGuestCart()
    expect(loadGuestCart()).toEqual([])
  })

  test('retains local data on request failure and shares concurrent requests', async () => {
    saveGuestCart([
      { productId: 'p1', variantId: 'v1', quantity: 1 },
    ])
    let resolveRequest
    api.post.mockImplementation(
      () => new Promise((resolve) => { resolveRequest = resolve }),
    )

    const first = mergeStoredGuestCart()
    const second = mergeStoredGuestCart()
    expect(api.post).toHaveBeenCalledTimes(1)
    resolveRequest({ data: { data: { merged: true, cart: { items: [] } } } })
    await Promise.all([first, second])
    expect(loadGuestCart()).toEqual([])

    saveGuestCart([
      { productId: 'p1', variantId: 'v1', quantity: 1 },
    ])
    api.post.mockRejectedValueOnce(new Error('network unavailable'))
    await expect(mergeStoredGuestCart()).rejects.toThrow('network unavailable')
    expect(loadGuestCart()).toHaveLength(1)
  })

  test('clear removes guest storage explicitly', () => {
    saveGuestCart([
      { productId: 'p1', variantId: 'v1', quantity: 1 },
    ])
    clearGuestCart()
    expect(loadGuestCart()).toEqual([])
  })
})
