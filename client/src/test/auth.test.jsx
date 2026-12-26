import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('../api.js', () => {
  const api = { post: vi.fn() }
  let refreshPromise = null
  return {
    api,
    setAccessToken: vi.fn(),
    refreshAuthSession: vi.fn(() => {
      refreshPromise ||= api
        .post('/auth/refresh')
        .then(({ data }) => data.data)
        .finally(() => {
          refreshPromise = null
        })
      return refreshPromise
    }),
  }
})

import { api, setAccessToken } from '../api.js'
import { AuthProvider, useAuth } from '../context/AuthContext.jsx'
import Login from '../pages/Login.jsx'
import Register from '../pages/Register.jsx'
import VerifyEmail from '../pages/VerifyEmail.jsx'

function Consumer() {
  const { user, loading, login, register, logout } = useAuth()
  if (loading) return <p>Loading</p>
  return (
    <div>
      <p>{user?.name || 'Guest'}</p>
      <button onClick={() => login({ identifier: 'test@example.com' })}>
        Login
      </button>
      <button onClick={() => register({ name: 'New User' })}>Register</button>
      <button onClick={logout}>Logout</button>
    </div>
  )
}

describe('authentication context', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  test('page reload refreshes and restores user', async () => {
    api.post.mockResolvedValueOnce({
      data: {
        data: {
          accessToken: 'access-token',
          user: { name: 'Reloaded User' },
        },
      },
    })

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    )

    await waitFor(() =>
      expect(screen.getByText('Reloaded User')).toBeInTheDocument(),
    )
    expect(setAccessToken).toHaveBeenCalledWith('access-token')
  })

  test('StrictMode startup shares one refresh request', async () => {
    api.post.mockResolvedValueOnce({
      data: {
        data: {
          accessToken: 'access-token',
          user: { name: 'Reloaded User' },
        },
      },
    })

    render(
      <StrictMode>
        <AuthProvider>
          <Consumer />
        </AuthProvider>
      </StrictMode>,
    )

    expect(await screen.findByText('Reloaded User')).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledTimes(1)
    expect(api.post).toHaveBeenCalledWith('/auth/refresh')
  })

  test('registration does not sign in until email verification', async () => {
    api.post
      .mockResolvedValueOnce({ data: { data: null } })
      .mockResolvedValueOnce({
        data: {
          data: {
            user: { name: 'Register User', emailVerified: false },
            verificationEmailSent: true,
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            accessToken: 'login-token',
            user: { name: 'Login User', emailVerified: true },
          },
        },
      })
      .mockResolvedValueOnce({ data: { data: null } })

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByText('Guest')).toBeInTheDocument())

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Register' }))
    expect(screen.getByText('Guest')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Login' }))
    expect(await screen.findByText('Login User')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Logout' }))
    expect(await screen.findByText('Guest')).toBeInTheDocument()
    expect(setAccessToken).toHaveBeenCalledWith(null)
  })

  test('login and register pages submit to auth APIs', async () => {
    api.post
      .mockResolvedValueOnce({ data: { data: null } })
      .mockResolvedValueOnce({
        data: {
          data: {
            accessToken: 'login-token',
            user: { name: 'Login User' },
          },
        },
      })
      .mockResolvedValueOnce({ data: { data: null } })
      .mockResolvedValueOnce({
        data: {
          data: {
            user: { name: 'Register User', emailVerified: false },
            verificationEmailSent: true,
          },
        },
      })

    const user = userEvent.setup()
    const { unmount } = render(
      <MemoryRouter>
        <AuthProvider>
          <Login />
        </AuthProvider>
      </MemoryRouter>,
    )
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/auth/refresh'),
    )
    await user.type(
      screen.getByLabelText('Email or Bangladesh mobile'),
      'test@example.com',
    )
    const loginPassword = screen.getByLabelText('Password')
    await user.type(loginPassword, 'StrongPass1')
    expect(loginPassword).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('checkbox', { name: 'Show password' }))
    expect(loginPassword).toHaveAttribute('type', 'text')
    await user.click(screen.getByRole('checkbox', { name: 'Show password' }))
    expect(loginPassword).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/auth/login', {
        identifier: 'test@example.com',
        password: 'StrongPass1',
      }),
    )

    unmount()
    render(
      <MemoryRouter initialEntries={['/register']}>
        <AuthProvider>
          <Routes>
            <Route path="/register" element={<Register />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/auth/refresh'),
    )
    await user.type(screen.getByLabelText('Full name'), 'New User')
    await user.type(screen.getByLabelText('Email address'), 'new@example.com')
    await user.type(screen.getByLabelText('Bangladesh mobile'), '01712345678')
    const registerPassword = screen.getByLabelText('Password')
    const confirmPassword = screen.getByLabelText('Re-enter your password')
    await user.type(registerPassword, 'StrongPass1')
    await user.type(confirmPassword, 'DifferentPass2')
    const showPasswords = screen.getByRole('checkbox', {
      name: 'Show passwords',
    })
    await user.click(showPasswords)
    expect(registerPassword).toHaveAttribute('type', 'text')
    expect(confirmPassword).toHaveAttribute('type', 'text')
    await user.click(showPasswords)
    expect(registerPassword).toHaveAttribute('type', 'password')
    expect(confirmPassword).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalledWith(
      '/auth/register',
      expect.any(Object),
    )

    await user.clear(confirmPassword)
    await user.type(confirmPassword, 'StrongPass1')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/auth/register', {
        name: 'New User',
        email: 'new@example.com',
        phone: '01712345678',
        password: 'StrongPass1',
      }),
    )
    expect(
      await screen.findByRole('heading', { name: 'Verify your email' }),
    ).toBeInTheDocument()
  })

  test('registration requires a phone number and no longer shows a static required badge', async () => {
    api.post.mockRejectedValueOnce(new Error('No active session'))

    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/register']}>
        <AuthProvider>
          <Register />
        </AuthProvider>
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('Full name'), 'New User')
    await user.type(screen.getByLabelText('Email address'), 'new@example.com')
    await user.type(screen.getByLabelText('Password'), 'StrongPass1')
    await user.type(
      screen.getByLabelText('Re-enter your password'),
      'StrongPass1',
    )
    expect(screen.queryByText('Required')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Phone number is required')).toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalledWith(
      '/auth/register',
      expect.any(Object),
    )
  })

  test('unverified login redirects to the verification page', async () => {
    api.post
      .mockResolvedValueOnce({ data: { data: null } })
      .mockRejectedValueOnce({
        response: { data: { code: 'EMAIL_NOT_VERIFIED' } },
      })

    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )

    await user.type(
      screen.getByLabelText('Email or Bangladesh mobile'),
      'customer@example.com',
    )
    await user.type(screen.getByLabelText('Password'), 'StrongPass1')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(
      await screen.findByRole('heading', { name: 'Verify your email' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Email address')).toHaveValue(
      'customer@example.com',
    )
  })

  test('verification page submits the code and starts a resend cooldown', async () => {
    api.post
      .mockResolvedValueOnce({ data: { data: null } })
      .mockResolvedValueOnce({
        data: { data: { message: 'If the account exists, a code was sent' } },
      })
      .mockResolvedValueOnce({
        data: {
          data: {
            accessToken: 'verified-access',
            user: { id: 'user-1', emailVerified: true },
          },
        },
      })

    const user = userEvent.setup()
    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/verify-email',
            state: {
              email: 'verify@example.com',
              verificationEmailSent: false,
            },
          },
        ]}
      >
        <AuthProvider>
          <Routes>
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/account" element={<p>Account edit form</p>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Resend code' }))
    expect(
      await screen.findByRole('button', { name: 'Resend code in 2:00' }),
    ).toBeDisabled()

    await user.type(screen.getByLabelText('6-digit verification code'), '012345')
    await user.click(screen.getByRole('button', { name: 'Verify email' }))

    expect(await screen.findByText('Account edit form')).toBeInTheDocument()
    expect(api.post).toHaveBeenNthCalledWith(3, '/auth/verify-email', {
      email: 'verify@example.com',
      code: '012345',
    })
    expect(setAccessToken).toHaveBeenCalledWith('verified-access')
  })

  test('admin login redirects to the admin dashboard', async () => {
    api.post
      .mockResolvedValueOnce({ data: { data: null } })
      .mockResolvedValueOnce({
        data: {
          data: {
            accessToken: 'admin-token',
            user: { name: 'Admin User', role: 'admin' },
          },
        },
      })

    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/admin" element={<p>Admin dashboard</p>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/auth/refresh'),
    )
    await user.type(
      screen.getByLabelText('Email or Bangladesh mobile'),
      'admin@gmail.com',
    )
    await user.type(screen.getByLabelText('Password'), 'StrongPass1')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Admin dashboard')).toBeInTheDocument()
  })
})
