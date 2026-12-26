import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../services/authService.js', () => ({
  changePassword: vi.fn(),
}))

import Account from '../pages/Account.jsx'
import PrivacySecurity from '../pages/PrivacySecurity.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { changePassword } from '../services/authService.js'

function renderAccount() {
  return render(
    <MemoryRouter initialEntries={['/account']}>
      <Routes>
        <Route path="/account" element={<Account />} />
        <Route path="/privacy-security" element={<PrivacySecurity />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('customer account settings', () => {
  const updateAvatar = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    updateAvatar.mockResolvedValue({
      avatar: 'https://cdn.example/avatar.jpg',
    })
    useAuth.mockReturnValue({
      user: {
        id: 'user-1',
        name: 'Maya Rahman',
        email: 'maya@example.com',
        phone: '+8801712345678',
        avatar: null,
      },
      loading: false,
      updateProfile: vi.fn(),
      updateAvatar,
    })
  })

  test('profile photo upload updates the signed-in user', async () => {
    const user = userEvent.setup()
    renderAccount()

    const photo = new File(['image'], 'avatar.jpg', { type: 'image/jpeg' })
    await user.upload(screen.getByLabelText('Upload profile photo'), photo)

    await waitFor(() => expect(updateAvatar).toHaveBeenCalledWith(photo))
    expect(screen.getByRole('heading', { name: 'My profile' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Current password')).not.toBeInTheDocument()
  })

  test('privacy and security page has three password fields and recovery link', async () => {
    const user = userEvent.setup()
    renderAccount()

    await user.click(screen.getAllByRole('link', { name: 'Privacy & security' })[0])

    expect(screen.getByLabelText('Current password')).toBeInTheDocument()
    expect(screen.getByLabelText('Current password')).toHaveValue('')
    expect(screen.getByLabelText('New password')).toBeInTheDocument()
    expect(screen.getByLabelText('Rewrite new password')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Forgot your current password?' }),
    ).toHaveAttribute('href', '/forgot-password')
  })

  test('each password field has an independent visibility toggle', async () => {
    const user = userEvent.setup()
    renderAccount()
    await user.click(screen.getAllByRole('link', { name: 'Privacy & security' })[0])

    const current = screen.getByLabelText('Current password')
    const newPassword = screen.getByLabelText('New password')
    const confirm = screen.getByLabelText('Rewrite new password')

    expect(current).toHaveAttribute('type', 'password')
    expect(newPassword).toHaveAttribute('type', 'password')
    expect(confirm).toHaveAttribute('type', 'password')

    await user.click(screen.getByRole('button', { name: 'Show current password' }))
    expect(current).toHaveAttribute('type', 'text')
    expect(newPassword).toHaveAttribute('type', 'password')

    await user.click(screen.getByRole('button', { name: 'Show new password' }))
    expect(newPassword).toHaveAttribute('type', 'text')
    expect(confirm).toHaveAttribute('type', 'password')

    await user.click(screen.getByRole('button', { name: 'Show rewrite new password' }))
    expect(confirm).toHaveAttribute('type', 'text')
  })

  test('new password confirmation must match before submission', async () => {
    const user = userEvent.setup()
    renderAccount()
    await user.click(screen.getAllByRole('link', { name: 'Privacy & security' })[0])

    await user.type(screen.getByLabelText('Current password'), 'CurrentPass1')
    await user.type(screen.getByLabelText('New password'), 'NewStrongPass2')
    await user.type(screen.getByLabelText('Rewrite new password'), 'DifferentPass3')
    await user.click(screen.getByRole('button', { name: 'Update password' }))

    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument()
    expect(changePassword).not.toHaveBeenCalled()
  })
})
