import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'
import CheckoutLoginProvider from '../components/CheckoutLoginProvider.jsx'
import CheckoutRoute from '../components/CheckoutRoute.jsx'
import CartSummary from '../components/CartSummary.jsx'
import { useCheckoutLogin } from '../context/CheckoutLoginContext.jsx'

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock('../context/AuthContext.jsx', async () => {
  const React = await import('react')
  const AuthContext = React.createContext(null)

  function AuthProvider({ children }) {
    const [user, setUser] = React.useState(null)
    const login = async (credentials) => {
      const signedInUser = await mocks.login(credentials)
      setUser(signedInUser)
      return signedInUser
    }

    return React.createElement(
      AuthContext.Provider,
      { value: { user, login } },
      children,
    )
  }

  return {
    AuthProvider,
    useAuth: () => React.useContext(AuthContext),
  }
})

vi.mock('sonner', () => ({
  toast: {
    error: mocks.toastError,
  },
}))

import { AuthProvider } from '../context/AuthContext.jsx'

function GuestCartCheckoutLink() {
  const { requestCheckoutLogin } = useCheckoutLogin()
  return (
    <CartSummary
      items={[]}
      onCheckout={(event) => {
        event.preventDefault()
        requestCheckoutLogin()
      }}
    />
  )
}

function TestApp({ directCheckout = false }) {
  return (
    <AuthProvider>
      <MemoryRouter initialEntries={[directCheckout ? '/checkout' : '/cart']}>
        <CheckoutLoginProvider>
          <Routes>
            <Route
              path="/cart"
              element={(
                <main>
                  <h1>Cart behind login</h1>
                  <GuestCartCheckoutLink />
                </main>
              )}
            />
            <Route
              path="/checkout"
              element={directCheckout ? <CheckoutRoute /> : <h1>Checkout content</h1>}
            />
          </Routes>
        </CheckoutLoginProvider>
      </MemoryRouter>
    </AuthProvider>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.login.mockResolvedValue({
    _id: 'customer-1',
    role: 'customer',
    emailVerified: true,
  })
})

test('checkout login preserves cart, then redirects after successful login', async () => {
  render(<TestApp />)
  const user = userEvent.setup()
  await user.click(screen.getByRole('link', { name: /Continue to checkout/ }))

  expect(mocks.toastError).toHaveBeenCalledWith(
    'Please login first to place your order.',
  )
  expect(screen.getByRole('heading', { name: 'Cart behind login' })).toBeInTheDocument()
  expect(screen.getByRole('dialog', { name: 'Sign in to continue' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute(
    'href',
    '/forgot-password',
  )
  expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
    'href',
    '/register',
  )
  expect(screen.getByRole('button', { name: 'Show password' })).toBeInTheDocument()

  await user.type(screen.getByRole('textbox', { name: 'Email or mobile number' }), 'buyer@example.com')
  await user.type(screen.getByLabelText('Password'), 'CorrectHorse1')
  await user.click(screen.getByRole('button', { name: 'Sign in and continue' }))

  expect(await screen.findByRole('heading', { name: 'Checkout content' })).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(mocks.login).toHaveBeenCalledWith({
    identifier: 'buyer@example.com',
    password: 'CorrectHorse1',
  })
})

test('failed login shows the authentication error inside the modal', async () => {
  mocks.login.mockRejectedValueOnce({
    response: { data: { message: 'Invalid email or password' } },
  })
  render(<TestApp />)
  const user = userEvent.setup()
  await user.click(screen.getByRole('link', { name: /Continue to checkout/ }))
  await user.type(screen.getByRole('textbox', { name: 'Email or mobile number' }), 'buyer@example.com')
  await user.type(screen.getByLabelText('Password'), 'WrongPassword1')
  await user.click(screen.getByRole('button', { name: 'Sign in and continue' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Invalid email or password',
  )
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

test('direct guest checkout redirects to cart and opens the login modal', async () => {
  render(<TestApp directCheckout />)

  await waitFor(() => {
    expect(screen.getByRole('heading', { name: 'Cart behind login' })).toBeInTheDocument()
  })
  expect(screen.getByRole('dialog', { name: 'Sign in to continue' })).toBeInTheDocument()
  expect(mocks.toastError).toHaveBeenCalledWith(
    'Please login first to place your order.',
  )
})
