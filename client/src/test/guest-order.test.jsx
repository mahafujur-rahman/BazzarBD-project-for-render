import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'

const mutate = vi.fn()
const lookupMock = {
  mutate,
  reset: vi.fn(),
  data: null,
  isError: false,
  isPending: false,
}

vi.mock('../hooks/useCheckout.js', () => ({
  useTrackOrder: () => lookupMock,
}))

import GuestLookup from '../pages/GuestLookup.jsx'

beforeEach(() => {
  mutate.mockReset()
  lookupMock.reset.mockReset()
  lookupMock.data = null
  lookupMock.isError = false
  lookupMock.isPending = false
})

test('order tracking requires all three details and submits normalized email', async () => {
  render(<GuestLookup />)

  expect(screen.getByRole('heading', { name: 'Track your order' })).toBeInTheDocument()
  expect(screen.getByText('Private order tracking')).toBeInTheDocument()

  const user = userEvent.setup()
  await user.type(screen.getByRole('textbox', { name: 'Order number' }), 'bd-2026-000123')
  await user.type(screen.getByLabelText('Email'), 'Buyer@Example.com')
  await user.type(screen.getByLabelText('Phone number'), '01712345678')
  await user.click(screen.getByRole('button', { name: 'Track Order' }))

  expect(mutate).toHaveBeenCalledWith({
    orderNumber: 'bd-2026-000123',
    email: 'buyer@example.com',
    phone: '01712345678',
  })
  expect(lookupMock.reset).toHaveBeenCalledOnce()
})

test('order tracking shows inline validation for incomplete details', async () => {
  render(<GuestLookup />)

  await userEvent.setup().click(screen.getByRole('button', { name: 'Track Order' }))

  expect(screen.getByText('Enter your order number')).toBeInTheDocument()
  expect(screen.getByText('Enter a valid email address')).toBeInTheDocument()
  expect(screen.getByText('Enter the phone number used for checkout')).toBeInTheDocument()
  expect(mutate).not.toHaveBeenCalled()
})

test('tracking result shows order progress without exposing contact or address details', () => {
  lookupMock.data = {
    orderNumber: 'BD-2026-000123-A1B2C3D4',
    customer: { name: 'Sample Customer', email: 'buyer@example.com' },
    items: [{
      productName: 'Sample Phone',
      imageUrl: 'https://example.com/phone.jpg',
      quantity: 2,
      lineTotal: 200,
    }],
    pricing: { grandTotal: 260, currency: 'BDT' },
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    orderStatus: 'processing',
    shippingAddress: { phone: '01712345678', fullAddress: 'Private address' },
    estimatedDelivery: {
      from: '2026-12-19T00:00:00.000Z',
      to: '2026-12-20T00:00:00.000Z',
    },
    statusHistory: [
      { status: 'pending', at: '2026-12-17T00:00:00.000Z' },
      { status: 'processing', at: '2026-12-18T00:00:00.000Z' },
    ],
  }
  render(<GuestLookup />)

  expect(screen.getByText('Sample Customer')).toBeInTheDocument()
  expect(screen.getByText('Sample Phone')).toBeInTheDocument()
  expect(screen.getByText('Quantity: 2')).toBeInTheDocument()
  expect(screen.getByText('Cash on delivery')).toBeInTheDocument()
  expect(screen.getByRole('list', { name: 'Order progress timeline' }).children).toHaveLength(2)
  expect(screen.queryByText('buyer@example.com')).not.toBeInTheDocument()
  expect(screen.queryByText('01712345678')).not.toBeInTheDocument()
  expect(screen.queryByText('Private address')).not.toBeInTheDocument()
})
