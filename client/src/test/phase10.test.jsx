import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  createReview: vi.fn(),
  useCreateReview: vi.fn(),
  createCoupon: vi.fn(),
  updateCoupon: vi.fn(),
  useCreateCoupon: vi.fn(),
  useUpdateCoupon: vi.fn(),
  useAdminCoupons: vi.fn(),
  useArchiveCoupon: vi.fn(),
  archiveCoupon: vi.fn(),
  changePassword: vi.fn(),
  useAuth: vi.fn(),
}))

vi.mock('../hooks/useReviews.js', () => ({ useCreateReview: mocks.useCreateReview }))
vi.mock('../hooks/useCoupons.js', () => ({
  useCreateCoupon: mocks.useCreateCoupon,
  useUpdateCoupon: mocks.useUpdateCoupon,
  useAdminCoupons: mocks.useAdminCoupons,
  useArchiveCoupon: mocks.useArchiveCoupon,
}))
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: mocks.useAuth }))
vi.mock('../services/authService.js', () => ({ changePassword: mocks.changePassword }))

import ReviewForm from '../components/ReviewForm.jsx'
import CouponForm from '../components/CouponForm.jsx'
import AdminCoupons from '../pages/AdminCoupons.jsx'
import Account from '../pages/Account.jsx'

beforeEach(() => {
  vi.clearAllMocks()
  mocks.createReview.mockResolvedValue({ _id: 'review-1' })
  mocks.createCoupon.mockResolvedValue({ _id: 'coupon-1' })
  mocks.updateCoupon.mockResolvedValue({ _id: 'coupon-1' })
  mocks.useCreateReview.mockReturnValue({ mutateAsync: mocks.createReview, isPending: false })
  mocks.useCreateCoupon.mockReturnValue({ mutateAsync: mocks.createCoupon, isPending: false })
  mocks.useUpdateCoupon.mockReturnValue({ mutateAsync: mocks.updateCoupon, isPending: false })
  mocks.useAdminCoupons.mockReturnValue({
    data: [{
      _id: 'coupon-1',
      code: 'SUMMER10',
      discountType: 'percentage',
      discountValue: 10,
      status: 'active',
      usedCount: 3,
      usageLimit: 10,
    }],
    isLoading: false,
    isError: false,
  })
  mocks.useArchiveCoupon.mockReturnValue({
    mutate: mocks.archiveCoupon,
    isPending: false,
  })
  mocks.useAuth.mockReturnValue({
    user: { name: 'Synthetic Customer', email: 'buyer@example.test', phone: '+8801712345678' },
    loading: false,
    updateProfile: vi.fn().mockResolvedValue({}),
  })
  mocks.changePassword.mockResolvedValue(undefined)
})

test('customer review form validates and submits a pending review', async () => {
  render(<ReviewForm productId="product-1" orderId="order-1" />)
  const user = userEvent.setup()
  await user.type(screen.getByRole('textbox', { name: 'Your review' }), 'Excellent synthetic test product')
  await user.click(screen.getByRole('button', { name: 'Submit review' }))
  await waitFor(() => expect(mocks.createReview).toHaveBeenCalledWith(expect.objectContaining({
    productId: 'product-1', orderId: 'order-1', rating: 5,
    comment: 'Excellent synthetic test product',
  })))
  expect(await screen.findByText('Your review is awaiting moderation.')).toBeInTheDocument()
})

test('customer review form displays backend eligibility errors', async () => {
  mocks.createReview.mockRejectedValueOnce({
    response: { data: { message: 'Reviews are available after delivery' } },
  })
  render(<ReviewForm productId="product-1" orderId="order-1" />)
  const user = userEvent.setup()
  await user.type(screen.getByRole('textbox', { name: 'Your review' }), 'Good product')
  await user.click(screen.getByRole('button', { name: 'Submit review' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Reviews are available after delivery',
  )
})

test('coupon form rejects percentage over 100 and normalizes codes before create', async () => {
  render(<CouponForm />)
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Coupon code'), 'summer10')
  await user.selectOptions(screen.getByLabelText('Discount type'), 'percentage')
  await user.clear(screen.getByLabelText('Discount value'))
  await user.type(screen.getByLabelText('Discount value'), '101')
  await user.click(screen.getByRole('button', { name: 'Create coupon' }))
  expect(await screen.findByText('Percentage discount cannot exceed 100')).toBeInTheDocument()
  expect(mocks.createCoupon).not.toHaveBeenCalled()

  await user.clear(screen.getByRole('spinbutton', { name: /Discount value/ }))
  await user.type(screen.getByRole('spinbutton', { name: /Discount value/ }), '10')
  await user.click(screen.getByRole('button', { name: 'Create coupon' }))
  await waitFor(() => expect(mocks.createCoupon).toHaveBeenCalledWith(expect.objectContaining({
    code: 'SUMMER10', discountType: 'percentage', discountValue: 10,
  })))
})

test('coupon edit form resets from the selected record and preserves its usage limits', async () => {
  const first = { _id: 'coupon-a', code: 'FIRST', discountType: 'fixed', discountValue: 25, minimumOrderAmount: 100, usageLimit: 10, perUserLimit: 1, status: 'active' }
  const { rerender } = render(<CouponForm coupon={first} />)
  const next = { _id: 'coupon-b', code: 'SECOND', discountType: 'percentage', discountValue: 20, minimumOrderAmount: 500, usageLimit: 50, perUserLimit: 2, status: 'inactive' }
  rerender(<CouponForm coupon={next} />)
  await waitFor(() => expect(screen.getByLabelText('Coupon code')).toHaveValue('SECOND'))
  expect(screen.getByLabelText('Global usage limit')).toHaveValue(50)
})

test('coupon management renders modern metrics and coupon cards', () => {
  render(<MemoryRouter><AdminCoupons /></MemoryRouter>)

  expect(screen.getByRole('heading', { name: 'Coupon list' })).toBeInTheDocument()
  expect(screen.getByText('SUMMER10')).toBeInTheDocument()
  expect(screen.getByText(/10% off/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Archive' })).toBeInTheDocument()
})

test('account profile update uses the current identity and exposes customer sections', async () => {
  const updateProfile = vi.fn().mockResolvedValue({})
  mocks.useAuth.mockReturnValue({
    user: { name: 'Synthetic Customer', email: 'buyer@example.test', phone: '+8801712345678' },
    loading: false,
    updateProfile,
  })
  render(<MemoryRouter><Account /></MemoryRouter>)
  const user = userEvent.setup()
  await user.clear(screen.getByLabelText('Full name'))
  await user.type(screen.getByLabelText('Full name'), 'Updated Customer')
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  await waitFor(() => expect(updateProfile).toHaveBeenCalledWith(expect.objectContaining({ name: 'Updated Customer' })))
  expect(screen.getByRole('link', { name: 'Addresses' })).toHaveAttribute('href', '/addresses')
  expect(screen.getByRole('link', { name: 'Wishlist' })).toHaveAttribute('href', '/wishlist')
})
