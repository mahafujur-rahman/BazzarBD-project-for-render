import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import Checkout from '../pages/Checkout.jsx'

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  useAddresses: vi.fn(),
  useCart: vi.fn(),
  useCheckoutQuote: vi.fn(),
  useCreateOrder: vi.fn(),
  requestCheckoutLogin: vi.fn(),
  mutateOrder: vi.fn(),
  clearCart: vi.fn(),
}))

vi.mock('../context/AuthContext.jsx', () => ({ useAuth: mocks.useAuth }))
vi.mock('../context/CheckoutLoginContext.jsx', () => ({
  useCheckoutLogin: () => ({
    requestCheckoutLogin: mocks.requestCheckoutLogin,
  }),
}))
vi.mock('../hooks/useAddresses.js', () => ({ useAddresses: mocks.useAddresses }))
vi.mock('../hooks/useCart.js', () => ({ useCart: mocks.useCart }))
vi.mock('../hooks/useCheckout.js', () => ({
  useCheckoutQuote: mocks.useCheckoutQuote,
  useCreateOrder: mocks.useCreateOrder,
}))
vi.mock('../hooks/useCoupons.js', () => ({
  useValidateCoupon: () => ({ mutateAsync: vi.fn() }),
}))

describe('authenticated checkout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    mocks.useAuth.mockReturnValue({
      user: {
        _id: 'customer-1',
        name: 'Synthetic Buyer',
        email: 'buyer@example.com',
        phone: '01712345678',
        role: 'customer',
        emailVerified: true,
      },
    })
    mocks.useAddresses.mockReturnValue({ addresses: [], add: vi.fn() })
    mocks.useCart.mockReturnValue({
      cart: {
        items: [{
          productId: 'product-1',
          variantId: 'variant-1',
          quantity: 2,
          product: { _id: 'product-1', name: 'Phone', variants: [] },
        }],
      },
      clear: mocks.clearCart,
    })
    mocks.useCheckoutQuote.mockReturnValue({
      data: {
        pricing: {
          subtotal: 200,
          deliveryFee: 60,
          discount: 0,
          tax: 0,
          grandTotal: 260,
        },
        delivery: {
          deliveryFee: 60,
          estimatedDaysMin: 2,
          estimatedDaysMax: 3,
          enabledPaymentMethods: ['cod', 'sslcommerz'],
        },
      },
      isLoading: false,
      isError: false,
    })
    mocks.useCreateOrder.mockReturnValue({
      mutateAsync: mocks.mutateOrder,
      isPending: false,
    })
    mocks.mutateOrder.mockResolvedValue({
      _id: 'order-1',
      orderNumber: 'BD-TEST-1',
    })
    mocks.clearCart.mockResolvedValue(undefined)
  })

  test('submits an authenticated order with server-priced items and an idempotency key', async () => {
    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/order-success" element={<p>Order complete</p>} />
        </Routes>
      </MemoryRouter>,
    )
    const user = userEvent.setup()
    for (const [label, value] of [
      ['Recipient name', 'Synthetic Buyer'],
      ['Phone', '01712345678'],
      ['Division', 'Dhaka'],
      ['District', 'Dhaka'],
      ['Upazila', 'Dhanmondi'],
      ['Area', 'Dhanmondi'],
      ['Full address', 'Synthetic Test Road'],
    ]) {
      await user.type(screen.getByLabelText(label), value)
    }
    await user.click(screen.getByRole('button', { name: 'Save address' }))
    await user.click(screen.getByRole('button', { name: 'Place order' }))

    await waitFor(() => expect(mocks.mutateOrder).toHaveBeenCalledTimes(1))
    const [{ payload, idempotencyKey }] = mocks.mutateOrder.mock.calls[0]
    expect(idempotencyKey).toMatch(/^[\da-f-]{36}$/i)
    expect(payload.items).toEqual([
      { productId: 'product-1', variantId: 'variant-1', quantity: 2 },
    ])
    expect(payload.address.phone).toBe('01712345678')
    expect(payload.address).not.toHaveProperty('email')
    expect(payload).not.toHaveProperty('guestAccessToken')
    expect(payload).not.toHaveProperty('customerSnapshot')
    expect(mocks.clearCart).not.toHaveBeenCalled()
    expect(await screen.findByText('Order complete')).toBeInTheDocument()
  })

  test('blocks an unverified customer from checkout', async () => {
    const defaultAddress = {
      _id: 'address-1',
      recipientName: 'Unverified Buyer',
      phone: '01712345678',
      division: 'Dhaka',
      district: 'Dhaka',
      upazila: 'Dhanmondi',
      area: 'Dhanmondi',
      fullAddress: 'Test Road',
      isDefault: true,
    }
    mocks.useAuth.mockReturnValue({
      user: {
        _id: 'customer-unverified',
        name: 'Unverified Buyer',
        role: 'customer',
        emailVerified: false,
      },
    })
    mocks.useAddresses.mockReturnValue({
      addresses: [defaultAddress],
      add: vi.fn(),
    })

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<Checkout />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email verification required',
    )
    expect(
      screen.getByRole('button', { name: 'Place order' }),
    ).toBeDisabled()
  })

  test('checkout selects the customer default address and quotes it without duplicating it', async () => {
    const defaultAddress = {
      _id: 'address-1',
      recipientName: 'Saved Buyer',
      phone: '01712345678',
      division: 'Dhaka',
      district: 'Dhaka',
      upazila: 'Dhanmondi',
      area: 'Dhanmondi',
      fullAddress: 'Saved Test Road',
      isDefault: true,
    }
    const add = vi.fn()
    mocks.useAuth.mockReturnValue({ user: { _id: 'customer-1', name: 'Saved Buyer', phone: '01712345678', role: 'customer', emailVerified: true } })
    mocks.useAddresses.mockReturnValue({ addresses: [defaultAddress], add })
    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/order-success" element={<p>Order complete</p>} />
        </Routes>
      </MemoryRouter>,
    )
    const user = userEvent.setup()
    await screen.findByRole('button', { name: 'Place order' })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Place order' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Place order' }))
    await waitFor(() => expect(mocks.mutateOrder).toHaveBeenCalledTimes(1))
    expect(mocks.mutateOrder.mock.calls[0][0].payload.address).toMatchObject({
      recipientName: 'Saved Buyer',
      fullAddress: 'Saved Test Road',
    })

    expect(add).not.toHaveBeenCalled()
  })

  test('checkout hides disabled payment methods and selects an enabled one', async () => {
    mocks.useCheckoutQuote.mockReturnValue({
      data: {
        pricing: {
          subtotal: 200,
          deliveryFee: 60,
          discount: 0,
          tax: 0,
          grandTotal: 260,
        },
        delivery: {
          deliveryFee: 60,
          estimatedDaysMin: 2,
          estimatedDaysMax: 3,
          enabledPaymentMethods: ['sslcommerz'],
        },
      },
      isLoading: false,
      isError: false,
    })
    mocks.useAuth.mockReturnValue({
      user: {
        _id: 'customer-1',
        name: 'Saved Buyer',
        role: 'customer',
        emailVerified: true,
      },
    })
    mocks.useAddresses.mockReturnValue({
      addresses: [{
        _id: 'address-1',
        recipientName: 'Saved Buyer',
        phone: '01712345678',
        division: 'Dhaka',
        district: 'Dhaka',
        upazila: 'Dhanmondi',
        area: 'Dhanmondi',
        fullAddress: 'Saved Test Road',
        isDefault: true,
      }],
      add: vi.fn(),
    })

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<Checkout />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('radio', { name: /Online payment/ })).toBeChecked()
    expect(screen.queryByRole('radio', { name: /Cash on Delivery/ })).not.toBeInTheDocument()
  })

  test('saved address selection is visibly and accessibly marked', async () => {
    const addresses = [
      {
        _id: 'address-1',
        recipientName: 'Default Buyer',
        phone: '01712345678',
        division: 'Dhaka',
        district: 'Dhaka',
        upazila: 'Dhanmondi',
        area: 'Dhanmondi',
        fullAddress: 'Default Road',
        isDefault: true,
      },
      {
        _id: 'address-2',
        recipientName: 'Other Buyer',
        phone: '01812345678',
        division: 'Dhaka',
        district: 'Dhaka',
        upazila: 'Gulshan',
        area: 'Gulshan',
        fullAddress: 'Other Road',
        isDefault: false,
      },
    ]
    mocks.useAuth.mockReturnValue({ user: { _id: 'customer-1', role: 'customer', emailVerified: true } })
    mocks.useAddresses.mockReturnValue({ addresses, add: vi.fn() })

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<Checkout />} />
        </Routes>
      </MemoryRouter>,
    )

    const user = userEvent.setup()
    const defaultButton = await screen.findByRole('button', {
      name: /Default Buyer/,
    })
    expect(defaultButton).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Selected')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Other Buyer/ }))
    expect(
      screen.getByRole('button', { name: /Other Buyer/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(defaultButton).toHaveAttribute('aria-pressed', 'false')
  })

  test('checkout progress shows one explicit number per step', () => {
    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <Routes>
          <Route path="/checkout" element={<Checkout />} />
        </Routes>
      </MemoryRouter>,
    )

    const progress = screen.getByRole('list', { name: 'Checkout progress' })
    expect(progress).toHaveClass('list-none')
    expect(within(progress).getByText('1')).toBeInTheDocument()
    expect(within(progress).getByText('2')).toBeInTheDocument()
    expect(within(progress).getByText('3')).toBeInTheDocument()
    expect(within(progress).getByText('Delivery').closest('li')).toHaveAttribute(
      'aria-current',
      'step',
    )
  })
})
