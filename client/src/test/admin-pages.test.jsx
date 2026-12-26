import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'

vi.mock('../hooks/useAdmin.js', () => ({
  useAdminCategories: vi.fn(),
  useAdminMutation: vi.fn(),
  useAdminProducts: vi.fn(),
  useAdminProduct: vi.fn(),
  useAdminOrders: vi.fn(),
  useAdminOrder: vi.fn(),
  useAdminCustomers: vi.fn(),
  useAdminCustomer: vi.fn(),
  useAdminInventory: vi.fn(),
  useAdminInventoryMovements: vi.fn(),
  useAdminPayments: vi.fn(),
}))

vi.mock('../services/adminService.js', () => ({
  adminApi: {
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
    updateProductStatus: vi.fn(),
    archiveProduct: vi.fn(),
    uploadImages: vi.fn(),
    deleteProductImage: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    updateCategoryStatus: vi.fn(),
    archiveCategory: vi.fn(),
    updateOrderStatus: vi.fn(),
    updateTracking: vi.fn(),
    collectCOD: vi.fn(),
    updateCustomerStatus: vi.fn(),
    createCustomer: vi.fn(),
    updateCustomer: vi.fn(),
    deleteCustomer: vi.fn(),
    adjustInventory: vi.fn(),
  },
}))

import {
  useAdminCategories,
  useAdminMutation,
  useAdminProducts,
  useAdminOrders,
  useAdminOrder,
  useAdminCustomers,
  useAdminCustomer,
  useAdminInventory,
  useAdminInventoryMovements,
  useAdminPayments,
} from '../hooks/useAdmin.js'
import { adminApi } from '../services/adminService.js'
import AdminProductForm from '../components/AdminProductForm.jsx'
import AdminProducts from '../pages/AdminProducts.jsx'
import AdminCategories from '../pages/AdminCategories.jsx'
import AdminOrders from '../pages/AdminOrders.jsx'
import AdminOrderDetails from '../pages/AdminOrderDetails.jsx'
import AdminCustomers from '../pages/AdminCustomers.jsx'
import AdminCustomerDetails from '../pages/AdminCustomerDetails.jsx'
import AdminInventory from '../pages/AdminInventory.jsx'
import AdminPayments from '../pages/AdminPayments.jsx'

const noPagination = { page: 1, limit: 20, total: 1, pages: 1 }

beforeEach(() => {
  vi.clearAllMocks()
  for (const hook of [
    useAdminCategories,
    useAdminProducts,
    useAdminOrders,
    useAdminOrder,
    useAdminCustomers,
    useAdminCustomer,
    useAdminInventory,
    useAdminInventoryMovements,
    useAdminPayments,
  ]) {
    hook.mockReturnValue({ data: [], isLoading: false, isError: false, refetch: vi.fn() })
  }
  for (const action of Object.values(adminApi)) action.mockResolvedValue({ data: { data: {} } })
  useAdminMutation.mockImplementation((action) => ({
    isPending: false,
    mutate: (variables, callbacks = {}) => {
      Promise.resolve(action(variables)).then((result) => callbacks.onSuccess?.(result))
    },
  }))
})

test('product create submits a structured product and starting inventory', async () => {
  useAdminCategories.mockReturnValue({ data: [{ _id: 'category-1', name: 'Books', status: 'active' }] })
  render(<MemoryRouter><AdminProductForm /></MemoryRouter>)
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Product name'), 'Test Book')
  await user.type(screen.getByLabelText('Slug'), 'test-book')
  await user.selectOptions(screen.getByLabelText('Category'), 'category-1')
  await user.type(screen.getByLabelText('Description'), 'A synthetic product for tests.')
  await user.click(screen.getByRole('button', { name: 'Add variant' }))
  await user.type(screen.getByLabelText('SKU'), 'BOOK-001')
  await user.clear(screen.getByLabelText('Price (BDT)'))
  await user.type(screen.getByLabelText('Price (BDT)'), '250')
  await user.clear(screen.getByLabelText('Starting stock'))
  await user.type(screen.getByLabelText('Starting stock'), '8')
  await user.click(screen.getByRole('button', { name: 'Create product' }))

  await waitFor(() => expect(adminApi.createProduct).toHaveBeenCalledWith(expect.objectContaining({
    name: 'Test Book',
    category: 'category-1',
    variants: [expect.objectContaining({ sku: 'BOOK-001', price: 250, stockOnHand: 8, reservedQty: 0 })],
  })))
})

test('product edit does not send inventory fields through generic product update', async () => {
  const product = {
    _id: 'product-1', name: 'Book', slug: 'book', description: 'Description',
    category: { _id: 'category-1' }, status: 'draft', variants: [{
      _id: 'variant-1', sku: 'BOOK-1', price: 100, stockOnHand: 12,
      reservedQty: 3, lowStockThreshold: 2, isActive: true, attributes: [],
    }], images: [],
  }
  useAdminCategories.mockReturnValue({ data: [{ _id: 'category-1', name: 'Books', status: 'active' }] })
  render(<MemoryRouter><AdminProductForm product={product} /></MemoryRouter>)
  const user = userEvent.setup()
  await user.clear(screen.getByLabelText('Price (BDT)'))
  await user.type(screen.getByLabelText('Price (BDT)'), '125')
  await user.click(screen.getByRole('button', { name: 'Save product' }))

  await waitFor(() => expect(adminApi.updateProduct).toHaveBeenCalledWith('product-1', expect.objectContaining({
    variants: [expect.objectContaining({ _id: 'variant-1', price: 125 })],
  })))
  const payload = adminApi.updateProduct.mock.calls[0][1]
  expect(payload.variants[0]).not.toHaveProperty('stockOnHand')
  expect(payload.variants[0]).not.toHaveProperty('reservedQty')
})

test('product list filters and archives through the existing admin APIs', async () => {
  const product = { _id: 'product-1', name: 'Book', slug: 'book', status: 'draft', variants: [], images: [] }
  useAdminProducts.mockReturnValue({ data: { items: [product], pagination: noPagination }, isLoading: false, isError: false })
  useAdminCategories.mockReturnValue({ data: [] })
  render(<MemoryRouter><AdminProducts /></MemoryRouter>)
  const user = userEvent.setup()
  expect(screen.getByText('Book')).toBeInTheDocument()
  await user.selectOptions(screen.getByLabelText('Status'), 'draft')
  expect(useAdminProducts).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'draft', page: 1 }))
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  await user.click(screen.getByRole('button', { name: 'Archive' }))
  await waitFor(() => expect(adminApi.archiveProduct).toHaveBeenCalledWith('product-1'))
})

test('category archive uses the safe archive endpoint', async () => {
  const category = { _id: 'category-1', name: 'Books', slug: 'books', status: 'active', sortOrder: 1 }
  useAdminCategories.mockReturnValue({ data: [category], isLoading: false, isError: false })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  render(<MemoryRouter><AdminCategories /></MemoryRouter>)
  await userEvent.click(screen.getByRole('button', { name: 'Archive' }))
  await waitFor(() => expect(adminApi.archiveCategory).toHaveBeenCalledWith('category-1'))
})

test('category form renders modern create-category sections', () => {
  useAdminCategories.mockReturnValue({
    data: [{ _id: 'category-1', name: 'Books', status: 'active' }],
    isLoading: false,
    isError: false,
  })
  render(
    <MemoryRouter>
      <AdminCategories />
    </MemoryRouter>,
  )

  expect(screen.getByRole('heading', { name: 'Create category' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Create category' })).toBeInTheDocument()
  expect(screen.getByLabelText('Parent category')).toBeInTheDocument()
})

test('order status changes require confirmation before the admin API is called', async () => {
  useAdminOrder.mockReturnValue({ data: {
    _id: 'order-1', orderNumber: 'BD-100', orderStatus: 'confirmed', paymentStatus: 'paid',
    paymentMethod: 'sslcommerz', createdAt: '2026-01-01', items: [], pricing: {},
    shippingAddress: {}, statusHistory: [],
  }, isLoading: false, isError: false })
  render(<MemoryRouter initialEntries={['/admin/orders/order-1']}><Routes><Route path="/admin/orders/:id" element={<AdminOrderDetails />} /></Routes></MemoryRouter>)
  expect(screen.getByRole('option', { name: 'Ready to ship' })).toBeInTheDocument()
  expect(screen.queryByRole('option', { name: 'Order cancelled' })).not.toBeInTheDocument()
  await userEvent.selectOptions(screen.getByLabelText('Next order status'), 'processing')
  await userEvent.click(screen.getByRole('button', { name: 'Review status update' }))
  expect(screen.getByRole('dialog')).toHaveTextContent('Ready to ship')
  expect(adminApi.updateOrderStatus).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Confirm update' }))
  await waitFor(() => expect(adminApi.updateOrderStatus).toHaveBeenCalledWith(
    'order-1',
    'processing',
    '',
    undefined,
  ))
})

test('orders list opens an in-page management drawer with order overview and history', async () => {
  const order = {
    _id: 'order-1',
    orderNumber: 'BD-100',
    orderStatus: 'confirmed',
    paymentStatus: 'paid',
    paymentMethod: 'sslcommerz',
    createdAt: '2026-01-01T10:00:00.000Z',
    customerSnapshot: { name: 'Ayesha', email: 'ayesha@example.com' },
    shippingAddress: { phone: '+8801712345678' },
    items: [{
      productName: 'Phone',
      quantity: 2,
      unitPrice: 500,
      lineTotal: 1000,
      variantId: 'variant-1',
    }],
    pricing: { grandTotal: 1000 },
    statusHistory: [
      { status: 'pending', actor: 'customer', note: 'Order created', at: '2026-01-01T10:00:00.000Z' },
      { status: 'confirmed', actorId: { name: 'Admin One' }, note: 'Verified', at: '2026-01-01T11:00:00.000Z' },
    ],
  }
  useAdminOrders.mockReturnValue({
    data: { items: [order], pagination: noPagination },
    isLoading: false,
    isError: false,
  })
  useAdminOrder.mockReturnValue({ data: order, isLoading: false, isError: false })

  render(<MemoryRouter><AdminOrders /></MemoryRouter>)

  expect(screen.getByText('Ayesha')).toBeInTheDocument()
  expect(screen.getByText('Phone')).toBeInTheDocument()
  expect(screen.getByText('SSLCommerz')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Manage Order' }))

  expect(screen.getByRole('dialog', { name: 'Manage order' })).toBeInTheDocument()
  expect(screen.getByText('ayesha@example.com')).toBeInTheDocument()
  expect(screen.getByText(/Admin One/)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Order progress' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Status history' })).toBeInTheDocument()
})

test('orders drawer previews and confirms a status update before calling the API', async () => {
  const order = {
    _id: 'order-2',
    orderNumber: 'BD-200',
    orderStatus: 'confirmed',
    paymentStatus: 'paid',
    paymentMethod: 'sslcommerz',
    createdAt: '2026-01-01T10:00:00.000Z',
    customerSnapshot: { name: 'Buyer' },
    shippingAddress: { phone: '+8801712345678' },
    items: [{ productName: 'Tablet', quantity: 1, unitPrice: 800, lineTotal: 800 }],
    pricing: { grandTotal: 800 },
    statusHistory: [],
  }
  useAdminOrders.mockReturnValue({
    data: { items: [order], pagination: noPagination },
    isLoading: false,
    isError: false,
  })
  useAdminOrder.mockReturnValue({ data: order, isLoading: false, isError: false })
  const user = userEvent.setup()

  render(<MemoryRouter><AdminOrders /></MemoryRouter>)
  await user.click(screen.getByRole('button', { name: 'Manage Order' }))
  await user.selectOptions(screen.getByLabelText('New order status'), 'processing')
  expect(screen.getByText('Ready to ship', { selector: 'p' })).toBeInTheDocument()
  await user.type(screen.getByLabelText('Admin note'), 'Packed and ready')
  await user.click(screen.getByRole('button', { name: 'Save status' }))
  expect(screen.getByRole('alertdialog')).toHaveTextContent('Ready to ship')
  expect(adminApi.updateOrderStatus).not.toHaveBeenCalled()

  await user.click(screen.getByRole('button', { name: 'Confirm & save' }))
  await waitFor(() => expect(adminApi.updateOrderStatus).toHaveBeenCalledWith(
    'order-2',
    'processing',
    'Packed and ready',
    undefined,
  ))
})

test('COD order drawer uses the collection endpoint for delivery completion', async () => {
  const order = {
    _id: 'order-cod',
    orderNumber: 'BD-COD-1',
    orderStatus: 'out_for_delivery',
    paymentStatus: 'pending',
    paymentMethod: 'cod',
    createdAt: '2026-01-01T10:00:00.000Z',
    shippingAddress: { recipientName: 'COD Buyer', phone: '+8801712345678' },
    items: [{ productName: 'Book', quantity: 1, unitPrice: 300, lineTotal: 300 }],
    pricing: { grandTotal: 300 },
    statusHistory: [],
  }
  useAdminOrders.mockReturnValue({
    data: { items: [order], pagination: noPagination },
    isLoading: false,
    isError: false,
  })
  useAdminOrder.mockReturnValue({ data: order, isLoading: false, isError: false })
  const user = userEvent.setup()

  render(<MemoryRouter><AdminOrders /></MemoryRouter>)
  await user.click(screen.getByRole('button', { name: 'Manage Order' }))
  const drawer = screen.getByRole('dialog', { name: 'Manage order' })
  expect(within(drawer).getByText('Unpaid')).toBeInTheDocument()
  await user.selectOptions(
    screen.getByLabelText('New order status'),
    'delivered',
  )
  const preview = screen.getByText('Status preview').parentElement
  expect(within(preview).getByText('Handover & Payment Completed')).toBeInTheDocument()
  await user.type(screen.getByLabelText('Admin note'), 'Cash received')
  await user.click(screen.getByRole('button', { name: 'Save status' }))
  await user.click(screen.getByRole('button', { name: 'Confirm & save' }))

  await waitFor(() => expect(adminApi.collectCOD).toHaveBeenCalledWith(
    'order-cod',
    'Cash received',
  ))
  expect(adminApi.updateOrderStatus).not.toHaveBeenCalled()
})

test('customers can be searched and blocked with the dedicated API', async () => {
  const customer = { _id: 'customer-1', name: 'Ayesha', email: 'a@example.com', phone: '+8801712345678', status: 'active', createdAt: '2026-01-01' }
  useAdminCustomers.mockReturnValue({ data: { items: [customer], pagination: noPagination }, isLoading: false, isError: false })
  render(<MemoryRouter><AdminCustomers /></MemoryRouter>)
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Search customers'), 'Ayesha')
  await user.click(screen.getByRole('button', { name: 'Block' }))
  await waitFor(() => expect(adminApi.updateCustomerStatus).toHaveBeenCalledWith('customer-1', 'blocked'))
})

test('customer list exposes edit and delete actions on each row', async () => {
  const customer = {
    _id: 'customer-1',
    name: 'Ayesha',
    email: 'a@example.com',
    phone: '+8801712345678',
    status: 'active',
    emailVerified: true,
    createdAt: '2026-01-01',
  }
  useAdminCustomers.mockReturnValue({
    data: { items: [customer], pagination: noPagination },
    isLoading: false,
    isError: false,
  })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  render(<MemoryRouter><AdminCustomers /></MemoryRouter>)
  expect(screen.getByRole('link', { name: 'Details' })).toHaveAttribute(
    'href',
    '/admin/customers/customer-1',
  )
  expect(screen.queryByRole('link', { name: 'User history' })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Order info' })).toHaveAttribute(
    'href',
    '/admin/customers/customer-1#orders',
  )
  const user = userEvent.setup()

  await user.click(screen.getByRole('button', { name: 'Edit' }))
  const nameInputs = screen.getAllByLabelText('Name')
  await user.clear(nameInputs[nameInputs.length - 1])
  await user.type(nameInputs[nameInputs.length - 1], 'Ayesha Updated')
  await user.click(screen.getByRole('button', { name: 'Save customer' }))
  await waitFor(() => expect(adminApi.updateCustomer).toHaveBeenCalledWith(
    'customer-1',
    { name: 'Ayesha Updated', email: 'a@example.com', phone: '+8801712345678' },
  ))

  expect(screen.queryByRole('button', { name: 'Recovery code' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(adminApi.deleteCustomer).toHaveBeenCalledWith('customer-1'))
})

test('admin customer page does not offer create customer', () => {
  useAdminCustomers.mockReturnValue({
    data: { items: [], pagination: noPagination },
    isLoading: false,
    isError: false,
  })
  render(<MemoryRouter><AdminCustomers /></MemoryRouter>)

  expect(screen.queryByRole('button', { name: 'Create customer' })).not.toBeInTheDocument()
  expect(screen.queryByText('Create customer')).not.toBeInTheDocument()
})

test('admin can edit, block, and delete a customer', async () => {
  useAdminCustomer.mockReturnValue({
    data: {
      customer: {
        _id: 'customer-1',
        name: 'Existing Buyer',
        email: 'buyer@example.com',
        phone: '+8801712345678',
        status: 'active',
        emailVerified: true,
        createdAt: '2026-01-01',
      },
      orders: [],
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  })

  vi.spyOn(window, 'confirm').mockReturnValue(true)
  render(
    <MemoryRouter initialEntries={['/admin/customers/customer-1']}>
      <Routes>
        <Route path="/admin/customers/:id" element={<AdminCustomerDetails />} />
        <Route path="/admin/customers" element={<p>Customer list</p>} />
      </Routes>
    </MemoryRouter>,
  )

  const user = userEvent.setup()
  expect(screen.getByRole('heading', { name: 'User history' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Order info' })).toBeInTheDocument()
  expect(screen.getByText('No orders recorded for this customer.')).toBeInTheDocument()
  await user.clear(screen.getByLabelText('Name'))
  await user.type(screen.getByLabelText('Name'), 'Updated Buyer')
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  await waitFor(() => expect(adminApi.updateCustomer).toHaveBeenCalledWith(
    'customer-1',
    { name: 'Updated Buyer', email: 'buyer@example.com', phone: '+8801712345678' },
  ))

  await user.click(screen.getByRole('button', { name: 'Block customer' }))
  expect(adminApi.updateCustomerStatus).toHaveBeenCalledWith('customer-1', 'blocked')
  expect(screen.queryByRole('button', { name: /recovery code/i })).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Delete customer' }))
  await waitFor(() => expect(adminApi.deleteCustomer).toHaveBeenCalledWith('customer-1'))
  expect(await screen.findByText('Customer list')).toBeInTheDocument()
})

test('customer details page displays saved profile details and full order data', () => {
  useAdminCustomer.mockReturnValue({
    data: {
      customer: {
        _id: 'customer-2',
        name: 'Samira Rahman',
        email: 'samira@example.com',
        phone: '+8801712345678',
        role: 'customer',
        status: 'active',
        emailVerified: true,
        phoneVerified: true,
        avatar: 'https://cdn.example.test/samira.png',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-02-01T00:00:00.000Z',
        lastLoginAt: '2026-02-02T00:00:00.000Z',
        addresses: [{
          _id: 'address-1',
          label: 'Home',
          recipientName: 'Samira Rahman',
          phone: '+8801712345678',
          division: 'Dhaka',
          district: 'Dhaka',
          upazila: 'Dhanmondi',
          area: 'Road 4',
          postalCode: '1205',
          fullAddress: 'House 10, Road 4',
          deliveryInstructions: 'Call on arrival',
          isDefault: true,
        }],
      },
      orders: [{
        _id: 'order-2',
        orderNumber: 'BD-200',
        paymentMethod: 'sslcommerz',
        paymentStatus: 'paid',
        orderStatus: 'shipped',
        createdAt: '2026-02-03T00:00:00.000Z',
        pricing: { grandTotal: 1250, currency: 'BDT' },
        items: [{
          productName: 'Cotton scarf',
          sku: 'SCARF-01',
          quantity: 2,
          unitPrice: 600,
          lineTotal: 1200,
          image: { url: 'https://cdn.example.test/scarf.png' },
        }],
        shippingAddress: {
          recipientName: 'Samira Rahman',
          phone: '+8801712345678',
          fullAddress: 'House 10, Road 4',
          area: 'Road 4',
          upazila: 'Dhanmondi',
          district: 'Dhaka',
          division: 'Dhaka',
        },
        statusHistory: [{
          previousStatus: 'processing',
          status: 'shipped',
          actor: 'admin',
          note: 'Handed to courier',
          at: '2026-02-04T00:00:00.000Z',
        }],
        tracking: { carrier: 'Local Courier', trackingNumber: 'TRACK-200' },
      }],
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  })

  render(
    <MemoryRouter initialEntries={['/admin/customers/customer-2']}>
      <Routes>
        <Route path="/admin/customers/:id" element={<AdminCustomerDetails />} />
      </Routes>
    </MemoryRouter>,
  )

  expect(screen.getByRole('img', { name: "Samira Rahman's profile" })).toHaveAttribute(
    'src',
    'https://cdn.example.test/samira.png',
  )
  expect(screen.getByText('Phone verified')).toBeInTheDocument()
  expect(screen.getByText('Member since').parentElement).toHaveTextContent('2026')
  expect(screen.getAllByText('House 10, Road 4')).toHaveLength(2)
  expect(screen.getByText(/Delivery instructions: Call on arrival/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'BD-200' })).toHaveAttribute(
    'href',
    '/admin/orders/order-2',
  )
  expect(screen.getByText('Cotton scarf')).toBeInTheDocument()
  expect(screen.getByText('TRACK-200')).toBeInTheDocument()
  expect(screen.getByText('Handed to courier')).toBeInTheDocument()
})

test('inventory changes require a reason and call the stock adjustment endpoint', async () => {
  const row = { productId: 'product-1', variantId: 'variant-1', productName: 'Book', sku: 'BOOK-1', stockOnHand: 8, reservedQty: 2, available: 6, lowStockThreshold: 1 }
  useAdminInventory.mockReturnValue({ data: { items: [row], pagination: noPagination }, isLoading: false, isError: false })
  useAdminInventoryMovements.mockReturnValue({ data: [], isLoading: false, isError: false })
  render(<MemoryRouter><AdminInventory /></MemoryRouter>)
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Adjust stock' }))
  await user.clear(screen.getByLabelText('Stock change'))
  await user.type(screen.getByLabelText('Stock change'), '-1')
  await user.type(screen.getByLabelText('Reason'), 'Cycle count')
  await user.click(screen.getByRole('button', { name: 'Record adjustment' }))
  await waitFor(() => expect(adminApi.adjustInventory).toHaveBeenCalledWith({
    productId: 'product-1', variantId: 'variant-1', quantity: -1, reason: 'Cycle count',
  }))
})

test('successful inventory adjustment refetches stock and movement lists', async () => {
  const refetchInventory = vi.fn()
  const refetchMovements = vi.fn()
  const row = {
    productId: 'product-1',
    variantId: 'variant-1',
    productName: 'Book',
    sku: 'BOOK-1',
    stockOnHand: 8,
    reservedQty: 2,
    available: 6,
    lowStockThreshold: 1,
  }
  useAdminInventory.mockReturnValue({
    data: { items: [row], pagination: noPagination },
    isLoading: false,
    isError: false,
    refetch: refetchInventory,
  })
  useAdminInventoryMovements.mockReturnValue({
    data: [],
    isLoading: false,
    isError: false,
    refetch: refetchMovements,
  })
  render(<MemoryRouter><AdminInventory /></MemoryRouter>)

  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Adjust stock' }))
  await user.clear(screen.getByLabelText('Stock change'))
  await user.type(screen.getByLabelText('Stock change'), '2')
  await user.type(screen.getByLabelText('Reason'), 'Supplier delivery')
  await user.click(screen.getByRole('button', { name: 'Record adjustment' }))

  await waitFor(() => {
    expect(refetchInventory).toHaveBeenCalled()
    expect(refetchMovements).toHaveBeenCalled()
  })
})

test('inventory accepts direct zero to set stock to zero', async () => {
  const row = {
    productId: 'product-1',
    variantId: 'variant-1',
    productName: 'Book',
    sku: 'BOOK-1',
    stockOnHand: 8,
    reservedQty: 0,
    available: 8,
    lowStockThreshold: 1,
  }
  useAdminInventory.mockReturnValue({
    data: { items: [row], pagination: noPagination },
    isLoading: false,
    isError: false,
  })
  useAdminInventoryMovements.mockReturnValue({
    data: [],
    isLoading: false,
    isError: false,
  })
  render(<MemoryRouter><AdminInventory /></MemoryRouter>)

  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Adjust stock' }))
  await user.clear(screen.getByLabelText('Stock change'))
  await user.type(screen.getByLabelText('Stock change'), '0')
  await user.type(screen.getByLabelText('Reason'), 'Stock count zero')
  await user.click(screen.getByRole('button', { name: 'Record adjustment' }))

  await waitFor(() => expect(adminApi.adjustInventory).toHaveBeenCalledWith({
    productId: 'product-1',
    variantId: 'variant-1',
    quantity: 0,
    reason: 'Stock count zero',
  }))
})

test('payment list displays provider verification without a manual paid action', async () => {
  useAdminPayments.mockReturnValue({ data: { items: [{
    _id: 'payment-1', transactionId: 'P123', order: { orderNumber: 'BD-200' },
    attemptNumber: 2, gateway: 'sslcommerz', amount: 500, currency: 'BDT',
    status: 'paid', verificationStatus: 'verified', createdAt: '2026-01-01', paidAt: '2026-01-01',
  }], pagination: noPagination }, isLoading: false, isError: false })
  render(<MemoryRouter><AdminPayments /></MemoryRouter>)
  await userEvent.click(screen.getByRole('button', { name: 'Payment attempts' }))
  expect(screen.getByText('P123')).toBeInTheDocument()
  expect(screen.getByText('BD-200')).toBeInTheDocument()
  expect(screen.getByText('verified')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /mark paid/i })).not.toBeInTheDocument()
})

