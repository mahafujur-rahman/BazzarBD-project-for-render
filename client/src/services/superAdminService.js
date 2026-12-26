import axios from 'axios'
import { apiBaseUrl } from '../api.js'

const storageKey = 'bazzarbd-super-admin-token'

export const superAdminApi = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: false,
})

let accessToken =
  typeof window !== 'undefined'
    ? window.sessionStorage.getItem(storageKey)
    : null

export function setSuperAdminToken(token) {
  accessToken = token
  if (typeof window === 'undefined') return
  if (token) window.sessionStorage.setItem(storageKey, token)
  else window.sessionStorage.removeItem(storageKey)
}

export function getSuperAdminToken() {
  return accessToken
}

superAdminApi.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

superAdminApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      setSuperAdminToken(null)
      window.dispatchEvent(new Event('super-admin:expired'))
    }
    return Promise.reject(error)
  },
)

async function get(path) {
  const { data } = await superAdminApi.get(path)
  return data.data
}

export const superAdminService = {
  login: async (payload) => {
    const { data } = await superAdminApi.post('/super-admin/auth/login', payload)
    setSuperAdminToken(data.data.accessToken)
    return data.data
  },
  me: () => get('/super-admin/auth/me'),
  admins: () => get('/super-admin/admins'),
  createAdmin: async (payload) => {
    const { data } = await superAdminApi.post('/super-admin/admins', payload)
    return data.data
  },
  updateAdmin: async (id, payload) => {
    const { data } = await superAdminApi.patch(
      `/super-admin/admins/${id}`,
      payload,
    )
    return data.data
  },
  updateStatus: async (id, status) => {
    const { data } = await superAdminApi.patch(
      `/super-admin/admins/${id}/status`,
      { status },
    )
    return data.data
  },
  deleteAdmin: async (id) => {
    const { data } = await superAdminApi.delete(`/super-admin/admins/${id}`)
    return data.data
  },
}
