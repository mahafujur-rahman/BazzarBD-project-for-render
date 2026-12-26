import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function ProtectedRoute({ children, admin = false, role }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  const requiredRole = admin ? 'admin' : role

  if (loading) return <div className="p-8">Loading...</div>
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  if (requiredRole && user.role !== requiredRole) {
    const destination = user.role === 'admin'
      ? '/admin'
      : user.role === 'customer'
        ? admin ? '/' : '/account'
        : '/'
    return <Navigate to={destination} replace />
  }
  return children
}
