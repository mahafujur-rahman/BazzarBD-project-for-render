import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { loadGuestCart } from '../utils/cartStorage.js'

vi.mock('../context/AuthContext.jsx', () => ({ useAuth: vi.fn() }))
vi.mock('../services/catalogService.js', () => ({ getProductById: vi.fn() }))
vi.mock('../services/cartService.js', () => ({
  addCartItem: vi.fn(),
  clearCart: vi.fn(),
  getCart: vi.fn(),
  mergeStoredGuestCart: vi.fn(),
  removeCartItem: vi.fn(),
  updateCartItem: vi.fn(),
}))

import { useAuth } from '../context/AuthContext.jsx'
import { getProductById } from '../services/catalogService.js'
import {
  addCartItem,
  clearCart,
  getCart,
  mergeStoredGuestCart,
  removeCartItem,
  updateCartItem,
} from '../services/cartService.js'
import { useCart } from '../hooks/useCart.js'
import { saveGuestCart } from '../utils/cartStorage.js'

const product = {
  _id: 'product-1',
  name: 'Phone',
  images: [],
  variants: [
    { _id: 'variant-1', price: 100, stockOnHand: 5, reservedQty: 0 },
    { _id: 'variant-2', price: 120, stockOnHand: 3, reservedQty: 0 },
  ],
}

function createWrapper(queryClient) {
  return function Wrapper({ children }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
  }
}

function createQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
}

describe('useCart', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    useAuth.mockReturnValue({ user: null })
    getProductById.mockResolvedValue(product)
    mergeStoredGuestCart.mockResolvedValue(null)
  })

  test('guest cart persists, reloads, separates variants and supports mutations', async () => {
    const queryClient = createQueryClient()
    saveGuestCart([
      { productId: 'product-1', variantId: 'variant-1', quantity: 1 },
    ])
    const hook = renderHook(() => useCart(), {
      wrapper: createWrapper(queryClient),
    })

    await waitFor(() => expect(hook.result.current.cart.items[0].product).toEqual(product))
    await act(() => hook.result.current.addItem('product-1', 'variant-1', 1))
    await act(() => hook.result.current.addItem('product-1', 'variant-2', 2))
    expect(loadGuestCart()).toEqual([
      { productId: 'product-1', variantId: 'variant-1', quantity: 2 },
      { productId: 'product-1', variantId: 'variant-2', quantity: 2 },
    ])

    await act(() =>
      hook.result.current.updateItem('product-1:variant-1', 3),
    )
    expect(loadGuestCart()[0].quantity).toBe(3)
    await act(() => hook.result.current.removeItem('product-1:variant-2'))
    expect(loadGuestCart()).toHaveLength(1)

    hook.unmount()
    const reloaded = renderHook(() => useCart(), {
      wrapper: createWrapper(createQueryClient()),
    })
    expect(reloaded.result.current.cart.items[0].quantity).toBe(3)
    await act(() => reloaded.result.current.clear())
    expect(loadGuestCart()).toEqual([])
  })

  test('customer mutations use the server cart and update cached state', async () => {
    const customerCart = {
      items: [
        { _id: 'item-1', product, variantId: 'variant-1', quantity: 1 },
      ],
    }
    useAuth.mockReturnValue({ user: { id: 'customer-1', role: 'customer' } })
    getCart.mockResolvedValue(customerCart)
    addCartItem.mockResolvedValue({
      items: [{ ...customerCart.items[0], quantity: 2 }],
    })
    updateCartItem.mockResolvedValue({ items: [] })
    removeCartItem.mockResolvedValue({ items: [] })
    clearCart.mockResolvedValue({ items: [] })

    const hook = renderHook(() => useCart(), {
      wrapper: createWrapper(createQueryClient()),
    })
    await waitFor(() => expect(hook.result.current.cart).toEqual(customerCart))
    await act(() => hook.result.current.addItem('product-1', 'variant-1', 1))
    expect(addCartItem).toHaveBeenCalledWith(
      {
        productId: 'product-1',
        variantId: 'variant-1',
        quantity: 1,
      },
      expect.objectContaining({ client: expect.any(Object) }),
    )
    await waitFor(() => expect(hook.result.current.cart.items[0].quantity).toBe(2))
    expect(localStorage.getItem('bazaarbd_guest_cart')).toBeNull()
  })
})
