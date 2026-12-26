import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, test, vi } from 'vitest'

vi.mock('../hooks/useReviews.js', () => ({
  useMyReviews: () => ({
    data: [
      {
        _id: 'review-1',
        product: { name: 'Phone' },
        status: 'approved',
        rating: 5,
        comment: 'Great product',
      },
    ],
    isLoading: false,
    isError: false,
  }),
}))

import ReviewHistory from '../pages/ReviewHistory.jsx'

test('my reviews page includes the shared account navigation', () => {
  render(
    <MemoryRouter initialEntries={['/reviews']}>
      <ReviewHistory />
    </MemoryRouter>,
  )

  expect(screen.getByRole('navigation', { name: 'Account settings' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Addresses/ })).toHaveAttribute('href', '/addresses')
  expect(screen.getByRole('heading', { name: 'My reviews' })).toBeInTheDocument()
  expect(screen.getByText('Great product')).toBeInTheDocument()
})
