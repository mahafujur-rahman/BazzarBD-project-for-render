import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, test } from 'vitest'
import OrderSuccess from '../pages/OrderSuccess.jsx'

function renderOrderSuccess(state) {
  return render(
    <MemoryRouter
      initialEntries={[{ pathname: '/order-success', state }]}
    >
      <Routes>
        <Route path="/order-success" element={<OrderSuccess />} />
      </Routes>
    </MemoryRouter>,
  )
}

test('renders a modern order confirmation with the order number and receipt status', () => {
  renderOrderSuccess({
    order: {
      orderNumber: 'BD-1234',
      receiptEmailStatus: 'sent',
      customerSnapshot: { email: 'customer@example.test' },
    },
  })

  expect(screen.getByRole('heading', { name: 'Thank you for your order' })).toBeInTheDocument()
  expect(screen.getByText('BD-1234')).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent(
    'customer@example.test',
  )
  expect(screen.getByRole('link', { name: 'Continue shopping' })).toHaveAttribute(
    'href',
    '/products',
  )
})

test('renders guest lookup details and a track-order action', () => {
  renderOrderSuccess({
    order: { orderNumber: 'BD-5678' },
    guestAccessToken: 'guest-token-value',
  })

  expect(screen.getByText('guest-token-value')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Track this order' })).toHaveAttribute(
    'href',
    '/track-order',
  )
})
