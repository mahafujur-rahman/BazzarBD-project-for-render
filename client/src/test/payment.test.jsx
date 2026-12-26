import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'

vi.mock('../hooks/usePayment.js', () => ({
  usePaymentStatus: vi.fn(),
  useRetryPayment: vi.fn(),
}))

import {
  usePaymentStatus,
  useRetryPayment,
} from '../hooks/usePayment.js'
import PaymentSuccess from '../pages/PaymentSuccess.jsx'
import PaymentFailed from '../pages/PaymentFailed.jsx'

beforeEach(() => {
  vi.clearAllMocks()
})

test('success page renders backend verified payment state', () => {
  usePaymentStatus.mockReturnValue({
    data: { status: 'paid' },
    isLoading: false,
    isError: false,
  })
  render(
    <MemoryRouter initialEntries={['/payment/success?attemptId=attempt-1']}>
      <PaymentSuccess />
    </MemoryRouter>,
  )

  expect(screen.getByText('Payment confirmed')).toBeInTheDocument()
})

test('failed page retries through backend payment service', async () => {
  usePaymentStatus.mockReturnValue({
    data: { status: 'failed' },
    isLoading: false,
    isError: false,
  })
  const mutateAsync = vi.fn().mockResolvedValue({
    redirectUrl: null,
  })
  useRetryPayment.mockReturnValue({
    mutateAsync,
    isPending: false,
  })
  render(
    <MemoryRouter initialEntries={['/payment/failed?attemptId=attempt-1']}>
      <PaymentFailed />
    </MemoryRouter>,
  )

  await userEvent.click(
    screen.getByRole('button', { name: 'Retry payment' }),
  )
  expect(mutateAsync).toHaveBeenCalledWith({
    paymentId: 'attempt-1',
    guestAccessToken: null,
  })
})

test('failed page does not offer retry while the gateway attempt is pending', () => {
  usePaymentStatus.mockReturnValue({
    data: { status: 'pending' },
    isLoading: false,
    isError: false,
  })
  useRetryPayment.mockReturnValue({ mutateAsync: vi.fn(), isPending: false })
  render(
    <MemoryRouter initialEntries={['/payment/failed?attemptId=attempt-1']}>
      <PaymentFailed />
    </MemoryRouter>,
  )

  expect(screen.getByText(/has not confirmed a final result yet/i)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Retry payment' })).not.toBeInTheDocument()
})
