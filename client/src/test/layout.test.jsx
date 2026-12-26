import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../hooks/useCatalog.js', () => ({
  useCategories: () => ({
    data: [{ _id: 'category-1', name: 'Phones' }],
  }),
  useProducts: vi.fn(),
}))

vi.mock('../hooks/useCart.js', () => ({
  useCart: () => ({ cart: { items: [] } }),
}))

import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useProducts } from '../hooks/useCatalog.js'

beforeEach(() => {
  useAuth.mockReturnValue({ user: null, logout: vi.fn() })
  useProducts.mockReturnValue({
    data: { items: [] },
    isLoading: false,
    isError: false,
  })
})

test('mobile navigation menu opens and closes accessibly', async () => {
  render(
    <MemoryRouter>
      <Navbar />
    </MemoryRouter>,
  )

  const user = userEvent.setup()
  const menuButton = screen.getByRole('button', { name: 'Open menu' })
  expect(menuButton).toHaveAttribute('aria-expanded', 'false')

  await user.click(menuButton)
  expect(
    screen.getByRole('button', { name: 'Close menu' }),
  ).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByRole('navigation', { name: 'Mobile' })).toBeInTheDocument()
})

test('authenticated navigation uses a dedicated account area', () => {
  useAuth.mockReturnValue({
    user: { name: 'Maya Rahman', role: 'customer' },
    logout: vi.fn(),
  })

  render(
    <MemoryRouter>
      <Navbar />
    </MemoryRouter>,
  )

  expect(
    screen.getByRole('link', { name: 'Account for Maya Rahman' }),
  ).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Orders' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Wishlist' })).toBeInTheDocument()
  expect(
    screen.getByRole('link', { name: 'Privacy & security' }),
  ).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Create account' })).toBeNull()
})

test('navbar exposes active states for guest routes', () => {
  useAuth.mockReturnValue({ user: null, logout: vi.fn() })
  render(
    <MemoryRouter initialEntries={['/login']}>
      <Navbar />
    </MemoryRouter>,
  )

  expect(screen.getByRole('link', { name: 'Login' })).toHaveClass(
    'bg-emerald-50',
    'text-emerald-800',
  )
})

test('navbar search suggests close spellings', async () => {
  useProducts.mockReturnValue({
    data: {
      items: [
        {
          _id: 'phone-1',
          name: 'Phone',
          slug: 'phone',
          category: { name: 'Phones' },
          variants: [{ price: 100 }],
        },
      ],
    },
  })

  render(
    <MemoryRouter>
      <Navbar />
    </MemoryRouter>,
  )

  const user = userEvent.setup()
  const input = screen.getByRole('combobox', { name: 'Search products' })
  await user.type(input, 'phne')

  expect(
    await screen.findByRole('option', { name: /Phone/ }),
  ).toBeInTheDocument()
  await user.click(screen.getByRole('option', { name: /Phone/ }))
  expect(input).toHaveValue('Phone')
})

test('footer exposes clear shopping and account navigation', () => {
  render(
    <MemoryRouter>
      <Footer />
    </MemoryRouter>,
  )

  expect(screen.getByRole('navigation', { name: 'Footer shop' })).toBeInTheDocument()
  expect(screen.getByRole('navigation', { name: 'Footer account' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Track your order' })).toHaveAttribute(
    'href',
    '/track-order',
  )
})
