import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function RoleRouteBoundary({ children }) {
  const { user, loading } = useAuth()
  const { pathname } = useLocation()

  if (/^\/super-admin(?:\/|$)/i.test(pathname)) {
    return children
  }

  if (loading) return <div className="p-8" role="status">Loading...</div>

  const isAdminRoute = /^\/admin(?:\/|$)/i.test(pathname)
  if (user?.role === 'admin' && !isAdminRoute) {
    return <Navigate to="/admin" replace />
  }
  if (user?.role === 'customer' && isAdminRoute) {
    return <Navigate to="/" replace />
  }

  return children
}
