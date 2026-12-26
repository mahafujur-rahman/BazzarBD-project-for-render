import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  useAddresses: vi.fn(),
  add: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock('../hooks/useAddresses.js', () => ({
  useAddresses: mocks.useAddresses,
}))

vi.mock('sonner', () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}))

import Addresses from '../pages/Addresses.jsx'

beforeEach(() => {
  vi.clearAllMocks()
  mocks.useAddresses.mockReturnValue({
    addresses: [
      {
        _id: 'address-1',
        label: 'Home',
        recipientName: 'Test Buyer',
        phone: '+8801712345678',
        email: 'buyer@example.com',
        division: 'Dhaka',
        district: 'Dhaka',
        upazila: 'Dhanmondi',
        area: 'Dhanmondi',
        postalCode: '1205',
        fullAddress: '12 Sample Road, Dhanmondi',
        deliveryInstructions: 'Call on arrival',
        isDefault: true,
      },
    ],
    add: mocks.add,
    update: mocks.update,
    remove: mocks.remove,
    isLoading: false,
    isError: false,
  })
  mocks.add.mockResolvedValue(undefined)
  mocks.update.mockResolvedValue(undefined)
  mocks.remove.mockResolvedValue(undefined)
})

test('saved address cards show details and reveal the edit form on demand', async () => {
  render(
    <MemoryRouter>
      <Addresses />
    </MemoryRouter>,
  )

  expect(screen.getByRole('heading', { name: 'Saved addresses' })).toBeInTheDocument()
  expect(screen.getByRole('navigation', { name: 'Account settings' })).toBeInTheDocument()
  expect(screen.getByText('Default', { exact: true })).toBeInTheDocument()
  expect(screen.getByText('12 Sample Road, Dhanmondi')).toBeInTheDocument()
  expect(screen.getByText('+8801712345678')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Update address' })).not.toBeInTheDocument()

  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Edit Home' }))

  expect(screen.getByRole('button', { name: 'Update address' })).toBeInTheDocument()
  expect(screen.getAllByLabelText('Recipient name')[0]).toHaveValue('Test Buyer')
  expect(screen.getAllByLabelText('Phone')[0]).toHaveValue('+8801712345678')
  expect(screen.getByRole('button', { name: 'Cancel editing Home' })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
})

test('deleting a saved address keeps the existing success notification', async () => {
  render(
    <MemoryRouter>
      <Addresses />
    </MemoryRouter>,
  )

  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Delete Home' }))

  await waitFor(() => {
    expect(mocks.remove).toHaveBeenCalledWith('address-1')
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Address deleted')
  })
})
