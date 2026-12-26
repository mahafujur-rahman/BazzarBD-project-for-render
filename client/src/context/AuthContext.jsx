import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { api, refreshAuthSession, setAccessToken } from '../api.js'
import {
  uploadProfileAvatar as uploadProfileAvatarApi,
  updateProfile as updateProfileApi,
  verifyEmail as verifyEmailApi,
} from '../services/authService.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    refreshAuthSession()
      .then(({ accessToken, user }) => {
        if (!mounted) return
        setAccessToken(accessToken)
        setUser(user)
      })
      .catch(() => {
        if (!mounted) return
        setAccessToken(null)
        setUser(null)
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })

    const handleExpired = () => {
      setAccessToken(null)
      setUser(null)
    }
    window.addEventListener('auth:expired', handleExpired)

    return () => {
      mounted = false
      window.removeEventListener('auth:expired', handleExpired)
    }
  }, [])

  async function login(credentials) {
    const { data } = await api.post('/auth/login', credentials)
    setAccessToken(data.data.accessToken)
    setUser(data.data.user)
    return data.data.user
  }

  async function register(payload) {
    const { data } = await api.post('/auth/register', payload)
    if (data.data.accessToken) {
      setAccessToken(data.data.accessToken)
      setUser(data.data.user)
    }
    return data.data
  }

  async function logout() {
    try {
      await api.post('/auth/logout')
    } finally {
      setAccessToken(null)
      setUser(null)
    }
  }

  const updateProfile = useCallback(async (payload) => {
    const updated = await updateProfileApi(payload)
    setUser(updated)
  }, [])

  const updateAvatar = useCallback(async (file) => {
    const updated = await uploadProfileAvatarApi(file)
    setUser(updated)
    return updated
  }, [])

  const verifyEmail = useCallback(async (payload) => {
    const result = await verifyEmailApi(payload)
    setAccessToken(result.accessToken)
    setUser(result.user)
    return result.user
  }, [])

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      updateProfile,
      updateAvatar,
      verifyEmail,
    }),
    [user, loading, updateAvatar, updateProfile, verifyEmail],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
