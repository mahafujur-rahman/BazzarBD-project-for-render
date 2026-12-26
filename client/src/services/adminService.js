import { api } from '../api.js'

async function get(path, params) {
  const { data } = await api.get(path, { params })
  return data.data
}

export const adminApi = {
  dashboard: (params) => get('/admin/dashboard/overview', params),
  products: (params) => get('/admin/products', params),
  product: (id) => get(`/admin/products/${id}`),
  categories: () => get('/admin/categories'),
  createCategory: (payload) => api.post('/admin/categories', payload),
  updateCategory: (id, payload) =>
    api.patch(`/admin/categories/${id}`, payload),
  updateCategoryStatus: (id, status) =>
    api.patch(`/admin/categories/${id}/status`, { status }),
  archiveCategory: (id) => api.delete(`/admin/categories/${id}`),
  createProduct: (payload) => api.post('/admin/products', payload),
  updateProduct: (id, payload) =>
    api.patch(`/admin/products/${id}`, payload),
  updateProductStatus: (id, status) =>
    api.patch(`/admin/products/${id}/status`, { status }),
  archiveProduct: (id) => api.delete(`/admin/products/${id}`),
  orders: (params) => get('/admin/orders', params),
  order: (id) => get(`/admin/orders/${id}`),
  updateOrderStatus: (id, status, note, action) =>
    api.patch(`/admin/orders/${id}/status`, { status, note, action }),
  updateTracking: (id, payload) =>
    api.patch(`/admin/orders/${id}/tracking`, payload),
  customers: (params) => get('/admin/customers', params),
  customer: (id) => get(`/admin/customers/${id}`),
  createCustomer: (payload) => api.post('/admin/customers', payload),
  updateCustomer: (id, payload) =>
    api.patch(`/admin/customers/${id}`, payload),
  updateCustomerStatus: (id, status) =>
    api.patch(`/admin/customers/${id}/status`, { status }),
  deleteCustomer: (id) => api.delete(`/admin/customers/${id}`),
  inventory: (params) => get('/admin/inventory', params),
  inventoryMovements: (params) =>
    get('/admin/inventory/movements', params),
  adjustInventory: (payload) =>
    api.post('/admin/inventory/adjust', payload),
  payments: (params) => get('/admin/payments', params),
  settings: () => get('/admin/settings'),
  updateSettings: (payload) => api.patch('/admin/settings', payload),
  deleteProductImage: (publicId) =>
    api.delete('/admin/uploads/product-images', { data: { publicId } }),
  uploadImages: async (files) => {
    const form = new FormData()
    files.forEach((file) => form.append('images', file))
    const { data } = await api.post('/admin/uploads/product-images', form)
    return data.data
  },
  collectCOD: (orderId, note) =>
    api.post(`/admin/orders/${orderId}/cod/collect`, { note }),
}
