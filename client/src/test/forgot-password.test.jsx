import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'

vi.mock('../services/authService.js', () => ({
  forgotPassword: vi.fn(),
  resendPasswordResetOtp: vi.fn(),
  verifyPasswordResetOtp: vi.fn(),
  resetPassword: vi.fn(),
}))

vi.mock('../utils/authNotifications.js', () => ({
  authNotifications: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    validation: vi.fn(),
  },
}))

import {
  forgotPassword,
  resetPassword,
  verifyPasswordResetOtp,
} from '../services/authService.js'
import ForgotPassword from '../pages/ForgotPassword.jsx'

function renderRecoveryPage() {
  return render(
    <MemoryRouter initialEntries={['/forgot-password']}>
      <Routes>
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  forgotPassword.mockResolvedValue({ message: 'If an account exists, code sent.' })
  verifyPasswordResetOtp.mockResolvedValue({
    resetAuthorization: 'a'.repeat(64),
  })
  resetPassword.mockResolvedValue({})
})

test('completes email, OTP, and password steps before redirecting to login', async () => {
  const user = userEvent.setup()
  renderRecoveryPage()

  await user.type(screen.getByLabelText('Email address'), 'RESET@example.com')
  await user.click(screen.getByRole('button', { name: 'Send Verification Code' }))
  expect(await screen.findByRole('heading', { name: 'Check your inbox' })).toBeInTheDocument()
  expect(forgotPassword).toHaveBeenCalledWith({ email: 'reset@example.com' })

  await user.type(screen.getByLabelText('Verification code'), '012345')
  await user.click(screen.getByRole('button', { name: 'Verify Code' }))
  expect(await screen.findByRole('heading', { name: 'Create a new password' })).toBeInTheDocument()
  expect(verifyPasswordResetOtp).toHaveBeenCalledWith({
    email: 'reset@example.com',
    code: '012345',
  })

  const passwordInput = screen.getByLabelText('New password')
  expect(passwordInput).toHaveAttribute('type', 'password')
  await user.click(screen.getByRole('button', { name: 'Show password' }))
  expect(passwordInput).toHaveAttribute('type', 'text')
  await user.type(passwordInput, 'StrongPass2')
  expect(screen.getByRole('progressbar', { name: 'Password strength' })).toHaveAttribute(
    'aria-valuenow',
    '4',
  )
  await user.click(screen.getByRole('button', { name: 'Update Password' }))

  expect(await screen.findByText('Login page')).toBeInTheDocument()
  await waitFor(() => expect(resetPassword).toHaveBeenCalledWith({
    resetAuthorization: 'a'.repeat(64),
    newPassword: 'StrongPass2',
  }))
})

test('shows verification errors without advancing the flow', async () => {
  verifyPasswordResetOtp.mockRejectedValue({
    response: { data: { message: 'The verification code is invalid or expired' } },
  })
  const user = userEvent.setup()
  renderRecoveryPage()

  await user.type(screen.getByLabelText('Email address'), 'reset@example.com')
  await user.click(screen.getByRole('button', { name: 'Send Verification Code' }))
  await user.type(screen.getByLabelText('Verification code'), '999999')
  await user.click(screen.getByRole('button', { name: 'Verify Code' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'The verification code is invalid or expired',
  )
  expect(screen.getByRole('heading', { name: 'Check your inbox' })).toBeInTheDocument()
})
