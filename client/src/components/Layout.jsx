import { Link, NavLink, Outlet } from 'react-router-dom'
import { ShoppingBag, UserRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useCart } from '../context/CartContext.jsx'

export default function Layout() {
  const { user, logout } = useAuth()
  const { items } = useCart()

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link to="/" className="text-xl font-bold text-emerald-700">
            BazaarBD
          </Link>
          <nav className="flex items-center gap-5 text-sm font-medium">
            <NavLink to="/products">Products</NavLink>
            <NavLink to="/cart" className="flex items-center gap-1">
              <ShoppingBag size={18} /> Cart ({items.length})
            </NavLink>
            {user ? (
              <>
                <NavLink to="/orders" className="flex items-center gap-1">
                  <UserRound size={18} /> Orders
                </NavLink>
                {user.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
                <button onClick={logout}>Logout</button>
              </>
            ) : (
              <NavLink to="/login">Login</NavLink>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto min-h-[calc(100vh-140px)] max-w-6xl px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t bg-white px-4 py-6 text-center text-sm text-slate-500">
        Bangladesh-wide delivery • BDT prices • COD or SSLCommerz
      </footer>
    </div>
  )
}
