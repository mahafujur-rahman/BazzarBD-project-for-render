import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'

const removeItem = vi.fn()
const requestCheckoutLogin = vi.fn()
const { toastSuccess, toastError } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: {
    success: toastSuccess,
    error: toastError,
  },
}))

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: null }),
}))

vi.mock('../context/CheckoutLoginContext.jsx', () => ({
  useCheckoutLogin: () => ({ requestCheckoutLogin }),
}))

vi.mock('../hooks/useCart.js', () => ({
  useCart: () => ({
    cart: {
      items: [
        {
          _id: 'item-1',
          productId: 'product-1',
          variantId: 'variant-1',
          quantity: 1,
          product: {
            _id: 'product-1',
            name: 'Phone',
            status: 'active',
            variants: [
              {
                _id: 'variant-1',
                isActive: true,
                stockOnHand: 2,
                reservedQty: 0,
                price: 100,
              },
            ],
            images: [],
          },
        },
      ],
    },
    isLoading: false,
    isError: false,
    updateItem: vi.fn(),
    removeItem,
    clear: vi.fn(),
  }),
}))

import Cart from '../pages/Cart.jsx'

beforeEach(() => {
  vi.clearAllMocks()
  removeItem.mockResolvedValue(undefined)
})

test('removing a cart item shows a success notification', async () => {
  render(
    <MemoryRouter>
      <Cart />
    </MemoryRouter>,
  )

  await userEvent.setup().click(
    screen.getByRole('button', { name: 'Remove item' }),
  )

  await waitFor(() =>
    expect(toastSuccess).toHaveBeenCalledWith('Item removed from cart'),
  )
})

test('guest checkout click requests login instead of navigating to checkout', async () => {
  render(
    <MemoryRouter>
      <Cart />
    </MemoryRouter>,
  )

  await userEvent.setup().click(
    screen.getByRole('link', { name: /Continue to checkout/ }),
  )

  expect(requestCheckoutLogin).toHaveBeenCalledTimes(1)
  expect(toastError).not.toHaveBeenCalled()
})
