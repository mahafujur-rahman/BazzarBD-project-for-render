import { api } from '../api.js'

export async function getAddresses() {
  const { data } = await api.get('/addresses')
  return data.data
}

export async function addAddress(payload) {
  const { data } = await api.post('/addresses', payload)
  return data.data
}

export async function updateAddress(id, payload) {
  const { data } = await api.patch(`/addresses/${id}`, payload)
  return data.data
}

export async function deleteAddress(id) {
  const { data } = await api.delete(`/addresses/${id}`)
  return data.data
}
