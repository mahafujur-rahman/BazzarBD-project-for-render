import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import ProductCard from '../components/ProductCard.jsx'
import ProductFilters from '../components/ProductFilters.jsx'
import ProductSort from '../components/ProductSort.jsx'
import Navbar from '../components/Navbar.jsx'
import AddressForm from '../components/AddressForm.jsx'
import ProductDetail from '../pages/ProductDetail.jsx'
import Home from '../pages/Home.jsx'
import Products from '../pages/Products.jsx'
import { useDebouncedValue } from '../hooks/useDebouncedValue.js'

const wishlistMock = vi.hoisted(() => ({
  wishlist: { products: [] },
  isLoading: false,
  addItem: vi.fn(),
  removeItem: vi.fn(),
}))
const checkoutMock = vi.hoisted(() => ({
  addToCart: vi.fn(),
  requestCheckoutLogin: vi.fn(),
}))

vi.mock('../hooks/useCatalog.js', () => ({
  useCategories: vi.fn(),
  useFeaturedProducts: vi.fn(),
  useProducts: vi.fn(),
  useProduct: vi.fn(),
}))

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: null, logout: vi.fn() }),
}))

vi.mock('../hooks/useCart.js', () => ({
  useCart: () => ({
    addItem: checkoutMock.addToCart,
    cart: { items: [] },
  }),
}))

vi.mock('../hooks/useWishlist.js', () => ({
  useWishlist: () => wishlistMock,
}))

vi.mock('../context/CheckoutLoginContext.jsx', () => ({
  useCheckoutLogin: () => ({
    requestCheckoutLogin: checkoutMock.requestCheckoutLogin,
  }),
}))

vi.mock('../hooks/useReviews.js', () => ({
  useProductReviews: () => ({ data: [] }),
}))

import {
  useCategories,
  useFeaturedProducts,
  useProduct,
  useProducts,
} from '../hooks/useCatalog.js'

function renderWithRouter(ui, route = '/') {
  return render(<MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>)
}

function BackButton() {
  const navigate = useNavigate()
  return <button onClick={() => navigate(-1)}>Back in history</button>
}

describe('public product UI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    checkoutMock.addToCart.mockResolvedValue(undefined)
    wishlistMock.wishlist = { products: [] }
    wishlistMock.isLoading = false
    wishlistMock.addItem.mockImplementation(async (productId) => {
      wishlistMock.wishlist = {
        products: [...wishlistMock.wishlist.products, { _id: productId }],
      }
    })
    wishlistMock.removeItem.mockImplementation(async (productId) => {
      wishlistMock.wishlist = {
        products: wishlistMock.wishlist.products.filter(
          (product) => product._id !== productId,
        ),
      }
    })
    useProducts.mockReturnValue({
      data: { items: [], pagination: { page: 1, pages: 0 } },
      isLoading: false,
      isError: false,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  test('homepage renders real category and product query data', () => {
    useCategories.mockReturnValue({
      data: [{ _id: 'category-1', name: 'Phones' }],
      isLoading: false,
    })
    useFeaturedProducts.mockReturnValue({
      data: [
        {
          _id: 'product-1',
          name: 'Phone',
          slug: 'phone',
          variants: [{ price: 100, stockOnHand: 5, reservedQty: 0 }],
          images: [],
        },
      ],
      isLoading: false,
    })
    useProducts.mockReturnValue({
      data: { items: [] },
      isLoading: false,
    })

    renderWithRouter(<Home />)
    expect(screen.getByRole('link', { name: 'Phones' })).toHaveAttribute(
      'href',
      '/products?category=category-1',
    )
    expect(screen.getByText('Phone')).toBeInTheDocument()
  })

  test('product card displays price and out-of-stock state', () => {
    renderWithRouter(
      <ProductCard
        product={{
          name: 'Sold out',
          slug: 'sold-out',
          variants: [
            {
              price: 500,
              stockOnHand: 2,
              reservedQty: 2,
            },
          ],
          images: [],
        }}
      />,
    )

    expect(screen.getByText('৳500')).toBeInTheDocument()
    expect(screen.getByText('Out of stock')).toBeInTheDocument()
  })

  test('product card highlights discounts and stock', () => {
    renderWithRouter(
      <ProductCard
        product={{
          name: 'Discounted phone',
          slug: 'discounted-phone',
          category: { name: 'Phones' },
          variants: [
            {
              isActive: true,
              price: 800,
              compareAtPrice: 1000,
              stockOnHand: 4,
              reservedQty: 0,
            },
          ],
          images: [],
        }}
      />,
    )

    expect(screen.getByText('20% OFF')).toBeInTheDocument()
    expect(screen.getByText('In stock')).toBeInTheDocument()
    expect(screen.getByText('Only 4 left')).toBeInTheDocument()
  })

  test('product detail changes selected SKU and toggles wishlist state', async () => {
    wishlistMock.wishlist = { products: [{ _id: 'product-1' }] }
    const productData = {
      _id: 'product-1',
      name: 'Phone',
      description: 'Description',
      category: { name: 'Phones' },
      images: [],
      variants: [
        {
          _id: 'variant-1',
          sku: 'PHONE-128',
          price: 100,
          stockOnHand: 5,
          reservedQty: 0,
          isActive: true,
          attributes: [{ name: 'Storage', value: '128 GB' }],
        },
        {
          _id: 'variant-2',
          sku: 'PHONE-256',
          price: 150,
          stockOnHand: 2,
          reservedQty: 0,
          isActive: true,
          attributes: [{ name: 'Storage', value: '256 GB' }],
        },
        {
          _id: 'variant-3',
          sku: 'PHONE-512',
          price: 200,
          stockOnHand: 1,
          reservedQty: 1,
          isActive: true,
          attributes: [{ name: 'Storage', value: '512 GB' }],
        },
      ],
    }
    useProduct.mockReturnValue({
      data: productData,
      isLoading: false,
      isError: false,
    })

    renderWithRouter(<ProductDetail />, '/products/phone')
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /256 GB/ }))

    expect(screen.getByText('SKU: PHONE-256')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /512 GB/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Buy now' })).toBeEnabled()

    const removeFromWishlist = screen.getByRole('button', {
      name: 'Remove from wishlist',
    })
    expect(removeFromWishlist).toHaveAttribute('aria-pressed', 'true')
    expect(removeFromWishlist).toHaveClass('text-rose-600')
    await user.click(removeFromWishlist)

    const addToWishlist = await screen.findByRole('button', {
      name: 'Add to wishlist',
    })
    expect(addToWishlist).toHaveAttribute('aria-pressed', 'false')
    await user.click(addToWishlist)

    const restoredRemoveButton = await screen.findByRole('button', {
      name: 'Remove from wishlist',
    })
    expect(restoredRemoveButton).toHaveAttribute('aria-pressed', 'true')
    expect(wishlistMock.addItem).toHaveBeenCalledWith('product-1')
    expect(wishlistMock.removeItem).toHaveBeenCalledWith('product-1')

    await user.click(screen.getByRole('button', { name: 'Buy now' }))
    await waitFor(() => {
      expect(checkoutMock.addToCart).toHaveBeenCalledWith(
        'product-1',
        'variant-2',
        1,
      )
    })
    expect(checkoutMock.requestCheckoutLogin).toHaveBeenCalledTimes(1)
  })

  test('search debounce updates only after the delay', async () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value, 350),
      { initialProps: { value: 'phone' } },
    )

    rerender({ value: 'laptop' })
    expect(result.current).toBe('phone')
    await act(async () => {
      vi.advanceTimersByTime(350)
    })
    expect(result.current).toBe('laptop')
    vi.useRealTimers()
  })

  test('filters and sort update the URL-backed filter state', async () => {
    useCategories.mockReturnValue({
      data: [{ _id: 'category-1', name: 'Phones' }],
      isLoading: false,
    })
    const onChange = vi.fn()
    const user = userEvent.setup()

    renderWithRouter(
      <ProductFilters
        filters={{ category: '', minPrice: '', maxPrice: '', inStock: '' }}
        onChange={onChange}
      />,
    )
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Category' }),
      'category-1',
    )
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'category-1', page: 1 }),
    )

    const sortChange = vi.fn()
    renderWithRouter(
      <ProductSort value="newest" onChange={sortChange} />,
    )
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Sort' }),
      'price_asc',
    )
    expect(sortChange).toHaveBeenCalledWith('price_asc')
  })

  test('mobile navigation opens and closes with keyboard controls', async () => {
    useCategories.mockReturnValue({
      data: [{ _id: 'category-1', name: 'Phones' }],
      isLoading: false,
    })
    renderWithRouter(<Navbar />)
    const user = userEvent.setup()
    const menuButton = screen.getByRole('button', { name: 'Open menu' })
    expect(menuButton).toHaveClass('md:hidden')
    expect(screen.getByRole('navigation', { name: 'Main' })).toHaveClass(
      'hidden',
      'md:flex',
    )

    await user.click(menuButton)
    expect(menuButton).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('navigation', { name: 'Mobile' })).toBeInTheDocument()
    expect(
      within(screen.getByRole('navigation', { name: 'Mobile' })).getByRole(
        'link',
        { name: 'Track Your Order' },
      ),
    ).toHaveAttribute('href', '/track-order')
    expect(screen.getByRole('link', { name: /Cart \(0\)/ })).toHaveAttribute('href', '/cart')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('navigation', { name: 'Mobile' })).toBeNull()
  })

  test('product pagination advances the page', async () => {
    useProducts.mockImplementation((filters) => ({
      data: {
        items: [
          {
            _id: 'product-1',
            name: 'Phone',
            slug: 'phone',
            variants: [{ price: 100, stockOnHand: 1, reservedQty: 0 }],
            images: [],
          },
        ],
        pagination: { page: Number(filters.page), pages: 2 },
      },
      isLoading: false,
      isError: false,
    }))

    renderWithRouter(<Products />, '/products')
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument()
    expect(screen.getByText('Phone').closest('.page-products-enter')).toBeInTheDocument()
  })

  test('product search updates URL-backed query after debounce', async () => {
    useProducts.mockReturnValue({
      data: { items: [], pagination: { page: 1, pages: 0 } },
      isLoading: false,
      isError: false,
    })
    vi.useFakeTimers()
    renderWithRouter(<Products />, '/products')

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search products' }), {
      target: { value: 'phone' },
    })
    await act(async () => {
      vi.advanceTimersByTime(350)
    })

    expect(useProducts).toHaveBeenLastCalledWith(
      expect.objectContaining({ q: 'phone', page: '1' }),
    )
    vi.useRealTimers()
  })

  test('product search suggests close spellings and applies a suggestion', async () => {
    useCategories.mockReturnValue({
      data: [],
      isLoading: false,
    })
    useProducts.mockImplementation((filters) => {
      if (filters.limit === '50') {
        return {
          data: {
            items: [
              {
                _id: 'phone-1',
                name: 'Phone',
                slug: 'phone',
                category: { name: 'Phones' },
                variants: [{ price: 100, stockOnHand: 5, reservedQty: 0 }],
                images: [],
              },
            ],
            pagination: { page: 1, pages: 1 },
          },
          isLoading: false,
          isError: false,
        }
      }
      return {
        data: { items: [], pagination: { page: 1, pages: 0 } },
        isLoading: false,
        isError: false,
      }
    })

    renderWithRouter(<Products />, '/products')
    const user = userEvent.setup()
    const input = screen.getByRole('searchbox', { name: 'Search products' })

    await user.type(input, 'phne')
    expect(
      await screen.findByRole('option', { name: /Phone/ }),
    ).toBeInTheDocument()
    expect(input).toHaveAttribute('aria-expanded', 'true')

    await user.click(screen.getByRole('option', { name: /Phone/ }))
    expect(input).toHaveValue('Phone')
  })

  test('product list follows browser history filter changes', async () => {
    useCategories.mockReturnValue({
      data: [
        { _id: 'category-one', name: 'One' },
        { _id: 'category-two', name: 'Two' },
      ],
      isLoading: false,
    })
    useProducts.mockReturnValue({
      data: { items: [], pagination: { page: 1, pages: 0 } },
      isLoading: false,
      isError: false,
    })

    render(
      <MemoryRouter
        initialEntries={[
          '/products?category=category-one',
          '/products?category=category-two',
        ]}
        initialIndex={1}
      >
        <Routes>
          <Route
            path="/products"
            element={<><Products /><BackButton /></>}
          />
        </Routes>
      </MemoryRouter>,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Back in history' }))

    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Category' })).toHaveValue(
        'category-one',
      ),
    )
    expect(useProducts).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: 'category-one' }),
    )
  })

  test('address form requires Bangladesh delivery fields', async () => {
    const onSubmit = vi.fn()
    renderWithRouter(
      <AddressForm onSubmit={onSubmit} />,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Save address' }))
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
