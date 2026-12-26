import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))
vi.mock('../hooks/useCheckout.js', () => ({
  useOrder: vi.fn(),
  useCancelOrder: vi.fn(),
  useMyOrders: vi.fn(),
}))
vi.mock('../hooks/useReviews.js', () => ({
  useCreateReview: vi.fn(() => ({ mutateAsync: vi.fn(), isPending: false })),
  useMyReviews: vi.fn(() => ({ data: [], isLoading: false, isError: false })),
}))

import {
  useCancelOrder,
  useMyOrders,
  useOrder,
} from '../hooks/useCheckout.js'
import { useMyReviews } from '../hooks/useReviews.js'
import { toast } from 'sonner'
import OrderDetails from '../pages/OrderDetails.jsx'
import OrderHistory from '../pages/OrderHistory.jsx'

beforeEach(() => {
  vi.clearAllMocks()
  useCancelOrder.mockReturnValue({ mutate: vi.fn(), isPending: false })
})

test('customer order tracking shows the status timeline, delivery estimate, and courier details', () => {
  useOrder.mockReturnValue({
    data: {
      _id: 'order-1',
      orderNumber: 'BD-TEST-1',
      createdAt: '2026-12-10T00:00:00.000Z',
      orderStatus: 'out_for_delivery',
      paymentMethod: 'sslcommerz',
      paymentStatus: 'paid',
      items: [{
        productName: 'Phone',
        image: { url: 'https://cdn.example.test/phone.png' },
        quantity: 2,
        unitPrice: 50,
        lineTotal: 100,
        variantId: 'variant-1',
      }],
      pricing: { grandTotal: 100 },
      deliverySnapshot: { estimatedDaysMin: 2, estimatedDaysMax: 3 },
      tracking: { carrier: 'Synthetic Courier', trackingNumber: 'TEST-TRACK-1' },
      statusHistory: [
        { status: 'pending', note: 'Order created', at: '2026-12-10T00:00:00.000Z' },
        { previousStatus: 'pending', status: 'confirmed', note: 'Verified', at: '2026-12-10T02:00:00.000Z' },
        { previousStatus: 'confirmed', status: 'processing', note: 'Packed', at: '2026-12-10T03:00:00.000Z' },
        { previousStatus: 'processing', status: 'shipped', note: 'Courier pickup', at: '2026-12-11T00:00:00.000Z' },
        { previousStatus: 'shipped', status: 'out_for_delivery', note: 'Reached destination facility', at: '2026-12-12T00:00:00.000Z' },
      ],
    },
    isLoading: false,
    isError: false,
  })

  render(
    <MemoryRouter initialEntries={['/orders/order-1']}>
      <Routes>
        <Route path="/orders/:id" element={<OrderDetails />} />
      </Routes>
    </MemoryRouter>,
  )

  expect(screen.getByRole('navigation', { name: 'Account settings' })).toBeInTheDocument()
  const tracking = screen.getByRole('region', { name: 'Shipment tracking' })
  expect(tracking).toHaveTextContent('Synthetic Courier')
  expect(tracking).toHaveTextContent('TEST-TRACK-1')
  expect(screen.getByRole('heading', { name: 'Delivery progress' })).toBeInTheDocument()
  const progress = screen.getByRole('region', { name: 'Delivery progress' })
  expect(within(progress).getByText('Ready for delivery')).toBeInTheDocument()
  expect(screen.getByText('Reached destination facility')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Phone' })).toHaveAttribute(
    'src',
    'https://cdn.example.test/phone.png',
  )
  expect(screen.getByText('Dec 12, 2026 – Dec 13, 2026')).toBeInTheDocument()
})

test('customer cancellation shows success and backend error feedback', () => {
  const mutate = vi.fn()
  useCancelOrder.mockReturnValue({ mutate, isPending: false })
  useOrder.mockReturnValue({
    data: {
      _id: 'order-1',
      orderNumber: 'BD-TEST-1',
      orderStatus: 'pending',
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      items: [],
      statusHistory: [],
    },
    isLoading: false,
    isError: false,
  })

  render(
    <MemoryRouter initialEntries={['/orders/order-1']}>
      <Routes>
        <Route path="/orders/:id" element={<OrderDetails />} />
      </Routes>
    </MemoryRouter>,
  )

  expect(screen.getByRole('navigation', { name: 'Account settings' })).toBeInTheDocument()
  screen.getByRole('button', { name: 'Cancel order' }).click()
  const callbacks = mutate.mock.calls[0][1]
  callbacks.onSuccess()
  callbacks.onError({ response: { data: { message: 'Cancellation is not eligible' } } })

  expect(toast.success).toHaveBeenCalledWith('Order cancelled successfully')
  expect(toast.error).toHaveBeenCalledWith('Cancellation is not eligible')
})

test('customer return submission and approved refund status are shown accurately', () => {
  const mutate = vi.fn()
  useCancelOrder.mockReturnValue({ mutate, isPending: false })
  useOrder.mockReturnValue({
    data: {
      _id: 'order-return',
      orderNumber: 'BD-RETURN-1',
      orderStatus: 'delivered',
      paymentMethod: 'sslcommerz',
      paymentStatus: 'paid',
      items: [],
      statusHistory: [],
    },
    isLoading: false,
    isError: false,
  })

  const firstRender = render(
    <MemoryRouter initialEntries={['/orders/order-return']}>
      <Routes>
        <Route path="/orders/:id" element={<OrderDetails />} />
      </Routes>
    </MemoryRouter>,
  )

  screen.getByRole('button', { name: 'Submit return request' }).click()
  expect(mutate.mock.calls[0][0]).toEqual({
    id: 'order-return',
    action: 'return',
    reason: '',
  })
  firstRender.unmount()

  useOrder.mockReturnValue({
    data: {
      _id: 'order-return',
      orderNumber: 'BD-RETURN-1',
      orderStatus: 'returned',
      paymentMethod: 'sslcommerz',
      paymentStatus: 'paid',
      items: [],
      statusHistory: [],
      returnRequest: { status: 'approved' },
    },
    isLoading: false,
    isError: false,
  })
  const pendingRender = render(
    <MemoryRouter initialEntries={['/orders/order-return']}>
      <Routes>
        <Route path="/orders/:id" element={<OrderDetails />} />
      </Routes>
    </MemoryRouter>,
  )
  expect(screen.getByText('Return approved — refund pending')).toBeInTheDocument()
  pendingRender.unmount()

  useOrder.mockReturnValue({
    data: {
      _id: 'order-return',
      orderNumber: 'BD-RETURN-1',
      orderStatus: 'returned',
      paymentMethod: 'sslcommerz',
      paymentStatus: 'refunded',
      items: [],
      statusHistory: [],
      returnRequest: { status: 'approved' },
    },
    isLoading: false,
    isError: false,
  })
  render(
    <MemoryRouter initialEntries={['/orders/order-return']}>
      <Routes>
        <Route path="/orders/:id" element={<OrderDetails />} />
      </Routes>
    </MemoryRouter>,
  )
  expect(screen.getByText('Return approved — refund completed')).toBeInTheDocument()
})

test('a review from another order does not block reviewing this delivered order', () => {
  useOrder.mockReturnValue({
    data: {
      _id: 'order-new',
      orderNumber: 'BD-NEW-1',
      orderStatus: 'completed',
      paymentMethod: 'sslcommerz',
      paymentStatus: 'paid',
      items: [{ product: 'product-1', productName: 'Phone', quantity: 1 }],
      pricing: { grandTotal: 50 },
      statusHistory: [],
    },
    isLoading: false,
    isError: false,
  })
  useMyReviews.mockReturnValue({
    data: [{
      product: { _id: 'product-1' },
      order: { _id: 'order-old' },
      status: 'approved',
    }],
    isLoading: false,
    isError: false,
  })

  render(
    <MemoryRouter initialEntries={['/orders/order-new']}>
      <Routes>
        <Route path="/orders/:id" element={<OrderDetails />} />
      </Routes>
    </MemoryRouter>,
  )

  expect(screen.getByRole('heading', { name: 'Write a review' })).toBeInTheDocument()
})

test('order history renders modern status and totals', () => {
  useMyOrders.mockReturnValue({
    data: [
      {
        _id: 'order-1',
        orderNumber: 'BD-100',
        orderStatus: 'shipped',
        paymentMethod: 'cod',
        paymentStatus: 'paid',
        createdAt: '2026-12-10T00:00:00.000Z',
        items: [{
          productName: 'Phone',
          image: { url: 'https://cdn.example.test/phone.png' },
          quantity: 2,
          unitPrice: 625,
          lineTotal: 1250,
        }],
        pricing: { grandTotal: 1250 },
      },
    ],
    isLoading: false,
    isError: false,
  })

  render(
    <MemoryRouter>
      <OrderHistory />
    </MemoryRouter>,
  )

  expect(screen.getByRole('navigation', { name: 'Account settings' })).toBeInTheDocument()
  expect(screen.getByText('BD-100')).toBeInTheDocument()
  expect(screen.getByText('Handed over to courier')).toBeInTheDocument()
  expect(screen.getByText('Phone')).toBeInTheDocument()
  expect(screen.getByText('Cash on delivery')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Phone' })).toHaveAttribute(
    'src',
    'https://cdn.example.test/phone.png',
  )
  expect(screen.getByText('৳1250')).toBeInTheDocument()
  expect(screen.getByText(/2 items/)).toBeInTheDocument()
})

test('order history shows completed refund status after admin completion', () => {
  useMyOrders.mockReturnValue({
    data: [{
      _id: 'order-return',
      orderNumber: 'BD-RETURN-1',
      orderStatus: 'returned',
      paymentMethod: 'sslcommerz',
      paymentStatus: 'refunded',
      returnRequest: { status: 'approved' },
      createdAt: '2026-12-10T00:00:00.000Z',
      items: [],
      pricing: { grandTotal: 160 },
    }],
    isLoading: false,
    isError: false,
  })

  render(
    <MemoryRouter>
      <OrderHistory />
    </MemoryRouter>,
  )

  expect(screen.getByText('Return approved · refund completed')).toBeInTheDocument()
})
