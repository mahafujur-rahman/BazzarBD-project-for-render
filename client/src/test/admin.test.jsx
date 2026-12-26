import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../hooks/useAdmin.js', () => ({
  useAdminDashboard: vi.fn(),
  useAdminPayments: vi.fn(),
  useAdminSettings: vi.fn(),
  useAdminMutation: vi.fn(),
}))

import { useAuth } from '../context/AuthContext.jsx'
import {
  useAdminDashboard,
  useAdminPayments,
  useAdminMutation,
  useAdminSettings,
} from '../hooks/useAdmin.js'
vi.mock('../hooks/useReviews.js', () => ({
  useAdminReviews: vi.fn(),
  useModerateReview: vi.fn(),
}))
import {
  useAdminReviews,
  useModerateReview,
} from '../hooks/useReviews.js'
import ProtectedRoute from '../components/ProtectedRoute.jsx'
import AdminDashboard from '../pages/AdminDashboard.jsx'
import AdminSettings from '../pages/AdminSettings.jsx'
import AdminPayments from '../pages/AdminPayments.jsx'
import AdminReviews from '../pages/AdminReviews.jsx'
import AdminSidebar from '../components/AdminSidebar.jsx'
import NotFound from '../pages/NotFound.jsx'
import RoleRouteBoundary from '../components/RoleRouteBoundary.jsx'

beforeEach(() => {
  vi.clearAllMocks()
})

test('protected route denies guest and customer but allows admin', () => {
  useAuth.mockReturnValue({ user: null, loading: false })
  const { unmount } = render(
    <MemoryRouter>
      <ProtectedRoute admin>
        <p>Admin content</p>
      </ProtectedRoute>
    </MemoryRouter>,
  )
  expect(screen.queryByText('Admin content')).not.toBeInTheDocument()
  unmount()

  useAuth.mockReturnValue({
    user: { role: 'customer' },
    loading: false,
  })
  const second = render(
    <MemoryRouter>
      <ProtectedRoute admin>
        <p>Admin content</p>
      </ProtectedRoute>
    </MemoryRouter>,
  )
  expect(screen.queryByText('Admin content')).not.toBeInTheDocument()
  second.unmount()

  useAuth.mockReturnValue({
    user: { role: 'admin' },
    loading: false,
  })
  render(
    <MemoryRouter>
      <ProtectedRoute admin>
        <p>Admin content</p>
      </ProtectedRoute>
    </MemoryRouter>,
  )
  expect(screen.getByText('Admin content')).toBeInTheDocument()
})

test('customers trying to open admin pages are redirected to the storefront', () => {
  useAuth.mockReturnValue({ user: { role: 'customer' }, loading: false })
  render(
    <MemoryRouter initialEntries={['/admin/customers']}>
      <RoleRouteBoundary>
      <Routes>
        <Route path="/admin/customers" element={<p>Admin customers</p>} />
        <Route path="/" element={<p>Storefront home</p>} />
      </Routes>
      </RoleRouteBoundary>
    </MemoryRouter>,
  )
  expect(screen.getByText('Storefront home')).toBeInTheDocument()
  expect(screen.queryByText('Admin customers')).not.toBeInTheDocument()
})

test.each(['/','/products/example','/profile','/cart','/login'])(
  'admin visiting %s is redirected to the admin dashboard',
  (path) => {
  useAuth.mockReturnValue({ user: { role: 'admin' }, loading: false })
  render(
    <MemoryRouter initialEntries={[path]}>
      <RoleRouteBoundary>
      <Routes>
        <Route path="/" element={<p>Storefront home</p>} />
        <Route path="/products/:slug" element={<p>Product page</p>} />
        <Route path="/profile" element={<p>Profile page</p>} />
        <Route path="/cart" element={<p>Cart page</p>} />
        <Route path="/login" element={<p>Login page</p>} />
        <Route path="/admin" element={<p>Admin dashboard</p>} />
      </Routes>
      </RoleRouteBoundary>
    </MemoryRouter>,
  )
  expect(screen.getByText('Admin dashboard')).toBeInTheDocument()
  expect(screen.queryByText(/page|storefront|login/i)).not.toBeInTheDocument()
  },
)

test('guest access redirects to login and remembers the requested URL', () => {
  function LoginLocation() {
    const location = useLocation()
    return <p>Requested {location.state.from.pathname}</p>
  }

  useAuth.mockReturnValue({ user: null, loading: false })
  render(
    <MemoryRouter initialEntries={['/orders']}>
      <Routes>
        <Route path="/orders" element={<ProtectedRoute role="customer"><p>Orders</p></ProtectedRoute>} />
        <Route path="/login" element={<LoginLocation />} />
      </Routes>
    </MemoryRouter>,
  )
  expect(screen.getByText('Requested /orders')).toBeInTheDocument()
})

test('not found page offers clear recovery paths', () => {
  render(
    <MemoryRouter>
      <NotFound />
    </MemoryRouter>,
  )

  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Go to homepage/ })).toHaveAttribute('href', '/')
  expect(screen.getByRole('link', { name: /Browse products/ })).toHaveAttribute('href', '/products')
})

test('dashboard loads real KPI response and date filters', () => {
  useAdminDashboard.mockReturnValue({
    data: {
      grossOrderValue: 1000,
      collectedRevenue: 800,
      pendingCOD: 200,
      refunds: 100,
      returnedItems: 7,
      netCollectedRevenue: 700,
      topProducts: [
        { _id: 'product-1', name: 'Smartphone', quantity: 4, revenue: 4800 },
        { _id: 'product-2', name: 'Headphones', quantity: 7, revenue: 2100 },
      ],
      recentOrders: [],
      lowStock: [],
    },
    isLoading: false,
    isError: false,
  })

  render(
    <MemoryRouter>
      <AdminDashboard />
    </MemoryRouter>,
  )
  expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  expect(screen.getByText('Business overview')).toBeInTheDocument()
  expect(screen.getByText('৳1000')).toBeInTheDocument()
  expect(screen.getByText('Net collected revenue')).toBeInTheDocument()
  expect(screen.getByText('Returned items')).toBeInTheDocument()
  expect(screen.getByText('Chart revenue')).toBeInTheDocument()
  expect(screen.getByText('৳6900')).toBeInTheDocument()
  expect(screen.getByText('Units sold')).toBeInTheDocument()
  expect(screen.getByText(/not profit/)).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Dashboard date from'), { target: { value: '2026-06-01' } })
  expect(useAdminDashboard).toHaveBeenLastCalledWith({ from: '2026-06-01', to: undefined })
})

test('refund management shows approved refund details and pending gateway status', () => {
  const mutate = vi.fn()
  useAdminMutation.mockReturnValue({ mutate, isPending: false })
  useAdminPayments.mockReturnValue({
    data: {
      items: [{
        _id: 'refund-1',
        recordType: 'refund',
        order: {
          _id: 'order-return',
          orderNumber: 'BD-RETURN-1',
          customerSnapshot: {
            name: 'Synthetic Customer',
            email: 'customer@example.test',
          },
        },
        gateway: 'sslcommerz',
        transactionId: 'SSL-REAL-1',
        amount: 160,
        currency: 'BDT',
        status: 'pending',
        refundStatus: 'pending',
        refundRequestedAt: '2026-12-17T00:00:00.000Z',
      }],
      pagination: { page: 1, limit: 20, total: 1, pages: 1 },
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  })

  render(
    <MemoryRouter>
      <AdminPayments />
    </MemoryRouter>,
  )

  expect(screen.getByRole('heading', { name: 'Refund management' })).toBeInTheDocument()
  expect(screen.getByText('BD-RETURN-1')).toBeInTheDocument()
  expect(screen.getByText('Synthetic Customer')).toBeInTheDocument()
  expect(screen.getByText('SSL-REAL-1')).toBeInTheDocument()
  expect(screen.getByText('BDT 160')).toBeInTheDocument()
  expect(screen.getByText(/Pending refund/)).toBeInTheDocument()
  expect(useAdminPayments).toHaveBeenCalledWith(
    expect.objectContaining({ recordType: 'refund' }),
  )
  screen.getByRole('button', { name: 'Complete refund' }).click()
  expect(mutate).toHaveBeenCalledWith('order-return')
})

test('review moderation renders modern review cards and actions', () => {
  useAdminReviews.mockReturnValue({
    data: [{
      _id: 'review-1',
      product: { name: 'Wireless Earbuds' },
      user: { name: 'Synthetic Customer' },
      rating: 5,
      comment: 'Excellent product',
      status: 'pending',
    }],
    isLoading: false,
    isError: false,
  })
  useModerateReview.mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  })

  render(
    <MemoryRouter>
      <AdminReviews />
    </MemoryRouter>,
  )

  expect(screen.getByRole('heading', { name: 'Customer reviews' })).toBeInTheDocument()
  expect(screen.getByText('Wireless Earbuds')).toBeInTheDocument()
  expect(screen.getByText(/Excellent product/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument()
})

test('settings update uses mutation feedback and mobile drawer opens', async () => {
  useAdminSettings.mockReturnValue({
    data: { storeName: 'BazaarBD', enabledPaymentMethods: ['cod'], minimumOrderAmount: 0, lowStockThreshold: 5 },
    isLoading: false,
    isError: false,
  })
  const mutate = vi.fn()
  useAdminMutation.mockReturnValue({ mutate })
  render(
    <MemoryRouter>
      <AdminSettings />
    </MemoryRouter>,
  )
  const codCheckbox = screen.getByLabelText('Cash on delivery')
  if (!codCheckbox.checked) await userEvent.click(codCheckbox)
  await userEvent.click(
    screen.getByRole('button', { name: 'Save store settings' }),
  )
  await waitFor(() => expect(mutate).toHaveBeenCalled())

  const onClose = vi.fn()
  const { rerender } = render(
    <MemoryRouter>
      <AdminSidebar open={false} onClose={onClose} />
    </MemoryRouter>,
  )
  rerender(
    <MemoryRouter>
      <AdminSidebar open onClose={onClose} />
    </MemoryRouter>,
  )
  expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Refund management' })).not.toBeInTheDocument()
})
