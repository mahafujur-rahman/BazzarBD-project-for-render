import { beforeEach, describe, expect, test } from 'vitest'
import {
  clearGuestCart,
  loadGuestCart,
  getGuestCartMergeId,
  saveGuestCart,
} from '../utils/cartStorage.js'

describe('guest cart storage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  test('persists, reloads and normalizes only safe cart fields', () => {
    saveGuestCart([
      {
        productId: 'product-1',
        variantId: 'variant-1',
        quantity: 2,
        name: 'Untrusted name',
        price: 999,
      },
      {
        productId: 'product-1',
        variantId: 'variant-1',
        quantity: 1,
      },
    ])

    expect(loadGuestCart()).toEqual([
      {
        productId: 'product-1',
        variantId: 'variant-1',
        quantity: 3,
      },
    ])
  })

  test('clear removes guest cart and invalid data reloads empty', () => {
    saveGuestCart([
      {
        productId: 'product-1',
        variantId: 'variant-1',
        quantity: 1,
      },
    ])
    clearGuestCart()
    expect(loadGuestCart()).toEqual([])
    expect(localStorage.getItem('bazaarbd_guest_cart_merge_id')).toBeNull()

    localStorage.setItem('bazaarbd_guest_cart', '{invalid')
    expect(loadGuestCart()).toEqual([])
  })

  test('merge ID remains stable until the guest cart changes', () => {
    saveGuestCart([
      { productId: 'p1', variantId: 'v1', quantity: 1 },
    ])
    const first = getGuestCartMergeId()
    expect(getGuestCartMergeId()).toBe(first)

    saveGuestCart([
      { productId: 'p1', variantId: 'v1', quantity: 2 },
    ])
    expect(getGuestCartMergeId()).not.toBe(first)
  })
})
