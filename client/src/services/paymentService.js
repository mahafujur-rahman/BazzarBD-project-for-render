import { api } from '../api.js'

export async function initiatePayment(payload, idempotencyKey) {
  const { data } = await api.post('/payments/initiate', payload, {
    headers: { 'Idempotency-Key': idempotencyKey },
  })
  return data.data
}

export async function retryPayment(paymentId, guestAccessToken) {
  const body = guestAccessToken ? { guestAccessToken } : {}
  const { data } = await api.post(
    `/payments/${paymentId}/retry`,
    body,
    {
      headers: {
        'Idempotency-Key': crypto.randomUUID(),
      },
    },
  )
  return data.data
}

export async function getPaymentStatus(paymentId, guestAccessToken) {
  const { data } = await api.get(`/payments/${paymentId}/status`, {
    headers: guestAccessToken
      ? { 'X-Guest-Access-Token': guestAccessToken }
      : undefined,
  })
  return data.data
}
