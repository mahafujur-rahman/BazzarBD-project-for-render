import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import Wishlist from '../pages/Wishlist.jsx'

const addItem = vi.fn()
const removeItem = vi.fn()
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

vi.mock('../hooks/useCart.js', () => ({
  useCart: () => ({ addItem }),
}))

vi.mock('../hooks/useWishlist.js', () => ({
  useWishlist: () => ({
    wishlist: {
      products: [{
        _id: 'product-1',
        name: 'Phone',
        images: [],
        variants: [{
          _id: 'variant-1',
          isActive: true,
          stockOnHand: 3,
          reservedQty: 0,
          price: 100,
        }],
      }],
    },
    isLoading: false,
    isError: false,
    removeItem,
  }),
}))

describe('wishlist actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    addItem.mockResolvedValue(undefined)
    removeItem.mockResolvedValue(undefined)
  })

  test('move to cart removes wishlist item only after add succeeds', async () => {
    render(<MemoryRouter><Wishlist /></MemoryRouter>)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Move to cart' }))
    await waitFor(() => expect(removeItem).toHaveBeenCalledWith('product-1'))
    expect(addItem).toHaveBeenCalledWith('product-1', 'variant-1', 1)
  })

  test('failed cart add keeps the product in the wishlist', async () => {
    addItem.mockRejectedValue(new Error('stock changed'))
    render(<MemoryRouter><Wishlist /></MemoryRouter>)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Move to cart' }))
    await waitFor(() => expect(addItem).toHaveBeenCalled())
    expect(removeItem).not.toHaveBeenCalled()
  })

  test('wishlist renders a modern saved-item card', () => {
    render(<MemoryRouter><Wishlist /></MemoryRouter>)

    expect(screen.getByRole('navigation', { name: 'Account settings' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'My wishlist' })).toBeInTheDocument()
    expect(screen.getByText('1 saved item')).toBeInTheDocument()
    expect(screen.getByText('In stock')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Move to cart' })).toBeEnabled()
  })

  test('removing a saved item shows a success notification', async () => {
    render(<MemoryRouter><Wishlist /></MemoryRouter>)
    await userEvent.setup().click(
      screen.getByRole('button', { name: 'Remove Phone' }),
    )

    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith('Removed from wishlist'),
    )
  })
})
