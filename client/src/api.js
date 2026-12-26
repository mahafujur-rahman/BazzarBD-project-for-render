import axios from 'axios'

export const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:5000/api/v1'

export const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
})

let accessToken = null
let refreshPromise = null

export function setAccessToken(token) {
  accessToken = token
}

export function refreshAuthSession() {
  refreshPromise ||= api
    .post('/auth/refresh')
    .then(({ data }) => data.data)
    .finally(() => {
      refreshPromise = null
    })
  return refreshPromise
}

function getCsrfToken() {
  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith('csrfToken='))
  return cookie ? decodeURIComponent(cookie.split('=').slice(1).join('=')) : null
}

function isAuthRoute(url = '') {
  const excludedRoutes = [
    '/auth/login',
    '/auth/register',
    '/auth/refresh',
    '/auth/logout',
    '/auth/verify-email',
    '/auth/resend-email-verification',
    '/auth/forgot-password',
    '/auth/resend-password-reset-otp',
    '/auth/verify-password-reset-otp',
    '/auth/reset-password',
  ]
  const pathname = new URL(url, api.defaults.baseURL).pathname
  return excludedRoutes.some((route) => pathname.endsWith(route))
}

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }

  if (
    ['post', 'put', 'patch', 'delete'].includes(
      config.method?.toLowerCase(),
    )
  ) {
    const csrfToken = getCsrfToken()
    if (csrfToken) config.headers['X-CSRF-Token'] = csrfToken
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    if (
      error.response?.status !== 401 ||
      originalRequest?._retry ||
      isAuthRoute(originalRequest?.url)
    ) {
      return Promise.reject(error)
    }

    originalRequest._retry = true

    try {
      const refreshed = await refreshAuthSession()
      setAccessToken(refreshed.accessToken)
      originalRequest.headers ||= {}
      originalRequest.headers.Authorization = `Bearer ${refreshed.accessToken}`
      return api(originalRequest)
    } catch (refreshError) {
      setAccessToken(null)
      window.dispatchEvent(new Event('auth:expired'))
      return Promise.reject(refreshError)
    }
  },
)
