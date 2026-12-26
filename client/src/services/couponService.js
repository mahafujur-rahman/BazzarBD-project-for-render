import { api } from '../api.js'

export async function validateCoupon(payload) {
  const { data } = await api.post('/coupons/validate', payload)
  return data.data
}

export async function getAdminCoupons() {
  const { data } = await api.get('/admin/coupons')
  return data.data
}

export async function createCoupon(payload) {
  const { data } = await api.post('/admin/coupons', payload)
  return data.data
}

export async function updateCoupon(id, payload) {
  const { data } = await api.patch(`/admin/coupons/${id}`, payload)
  return data.data
}

export async function archiveCoupon(id) {
  const { data } = await api.delete(`/admin/coupons/${id}`)
  return data.data
}
