import { api } from '../api.js'

export async function getProductReviews(productId) {
  const { data } = await api.get(`/products/${productId}/reviews`)
  return data.data
}

export async function createReview(payload) {
  const { data } = await api.post('/reviews', payload)
  return data.data
}

export async function getMyReviews() {
  const { data } = await api.get('/users/me/reviews')
  return data.data
}

export async function getAdminReviews() {
  const { data } = await api.get('/admin/reviews')
  return data.data
}

export async function moderateReview(id, payload) {
  const { data } = await api.patch(
    `/admin/reviews/${id}/moderation`,
    payload,
  )
  return data.data
}
