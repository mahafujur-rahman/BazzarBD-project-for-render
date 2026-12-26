import { api } from '../api.js'

export async function login(payload) {
  const { data } = await api.post('/auth/login', payload)
  return data.data
}

export async function register(payload) {
  const { data } = await api.post('/auth/register', payload)
  return data.data
}

export async function forgotPassword(payload) {
  const { data } = await api.post('/auth/forgot-password', payload)
  return data
}

export async function resendPasswordResetOtp(payload) {
  const { data } = await api.post('/auth/resend-password-reset-otp', payload)
  return data
}

export async function verifyPasswordResetOtp(payload) {
  const { data } = await api.post('/auth/verify-password-reset-otp', payload)
  return data.data
}

export async function resetPassword(payload) {
  const { data } = await api.post('/auth/reset-password', payload)
  return data
}

export async function updateProfile(payload) {
  const { data } = await api.patch('/auth/me', payload)
  return data.data
}

export async function uploadProfileAvatar(file) {
  const form = new FormData()
  form.append('images', file)
  const { data } = await api.post('/auth/me/avatar', form)
  return data.data
}

export async function changePassword(payload) {
  const { data } = await api.patch('/auth/change-password', payload)
  return data
}

export async function verifyEmail(payload) {
  const { data } = await api.post('/auth/verify-email', payload)
  return data.data
}

export async function resendEmailVerification(payload) {
  const { data } = await api.post('/auth/resend-email-verification', payload)
  return data.data
}

export async function resendMyEmailVerification() {
  const { data } = await api.post('/auth/me/email-verification/resend')
  return data.data
}
