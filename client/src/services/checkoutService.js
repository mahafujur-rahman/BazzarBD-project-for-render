import { api } from '../api.js'

export async function quoteCheckout(payload) {
  const { data } = await api.post('/checkout/quote', payload)
  return data.data
}

export async function createOrder(payload, idempotencyKey) {
  const { data } = await api.post('/orders', payload, {
    headers: { 'Idempotency-Key': idempotencyKey },
  })
  return data.data
}

export async function getMyOrders() {
  const { data } = await api.get('/orders/my-orders')
  return data.data
}

export async function getOrder(id) {
  const { data } = await api.get(`/orders/${id}`)
  return data.data
}

export async function cancelOrder(id, payload = {}) {
  const { data } = await api.post(`/orders/${id}/cancel`, payload)
  return data.data
}

export async function trackOrder(payload) {
  const { data } = await api.post('/orders/track', payload)
  return data.data
}
