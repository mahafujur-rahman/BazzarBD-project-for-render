import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'

const settingsMock = vi.hoisted(() => ({
  mutate: vi.fn(),
}))

vi.mock('../hooks/useAdmin.js', () => ({
  useAdminMutation: () => ({
    mutate: settingsMock.mutate,
    isPending: false,
  }),
  useAdminSettings: () => ({
    data: {
      storeName: 'BazaarBD',
      minimumOrderAmount: 0,
      lowStockThreshold: 5,
      deliveryFee: 70,
      deliveryDaysMin: 2,
      deliveryDaysMax: 4,
      enabledPaymentMethods: ['cod'],
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}))

import AdminSettings from '../pages/AdminSettings.jsx'

beforeEach(() => {
  settingsMock.mutate.mockReset()
})

test('store settings configures flat nationwide delivery without zone management', async () => {
  render(
    <MemoryRouter>
      <AdminSettings />
    </MemoryRouter>,
  )

  expect(screen.getByLabelText('Flat delivery fee (BDT)')).toHaveValue(70)
  expect(screen.queryByText(/delivery zones/i)).not.toBeInTheDocument()

  const user = userEvent.setup()
  const minimumDays = screen.getByLabelText('Estimated minimum days')
  await user.clear(minimumDays)
  await user.type(minimumDays, '5')
  await user.click(screen.getByRole('button', { name: 'Save store settings' }))
  expect(
    await screen.findByText('Maximum delivery days must be at least the minimum'),
  ).toBeInTheDocument()
  expect(settingsMock.mutate).not.toHaveBeenCalled()

  await user.clear(minimumDays)
  await user.type(minimumDays, '2')
  await user.click(screen.getByRole('button', { name: 'Save store settings' }))
  await waitFor(() => {
    expect(settingsMock.mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        deliveryFee: 70,
        deliveryDaysMin: 2,
        deliveryDaysMax: 4,
      }),
      expect.any(Object),
    )
  })

})

test('store settings renders modern configuration sections', () => {
  render(
    <MemoryRouter>
      <AdminSettings />
    </MemoryRouter>,
  )

  expect(screen.getByRole('heading', { name: 'Store identity' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Nationwide delivery' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'SEO & discovery' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Save store settings' })).toBeInTheDocument()
})
