import { Menu } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

const sectionNames = {
  '/admin': 'Dashboard',
  '/admin/products': 'Products',
  '/admin/products/new': 'Create product',
  '/admin/categories': 'Categories',
  '/admin/orders': 'Orders',
  '/admin/customers': 'Customers',
  '/admin/inventory': 'Inventory',
  '/admin/payments': 'Payments',
  '/admin/payments?view=refund': 'Refund management',
  '/admin/settings': 'Settings',
  '/admin/reviews': 'Reviews',
  '/admin/coupons': 'Coupons',
}

export default function AdminHeader({ onMenu, open = false }) {
  const { user, logout } = useAuth()
  const { pathname, search } = useLocation()
  const title = sectionNames[`${pathname}${search}`] ||
    sectionNames[pathname] ||
    (pathname.startsWith('/admin/products/') ? 'Edit product' :
      pathname.startsWith('/admin/orders/') ? 'Order details' :
        pathname.startsWith('/admin/customers/') ? 'Customer details' : 'Admin')
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 shadow-[0_4px_20px_rgba(15,23,42,0.04)] backdrop-blur sm:px-6">
      <button onClick={onMenu} className="md:hidden" aria-label="Open admin menu" aria-controls="admin-navigation" aria-expanded={open}>
        <Menu />
      </button>
      <h1 className="mr-auto ml-3 text-lg font-semibold text-slate-800 md:ml-0">{title}</h1>
      <p className="hidden text-sm text-slate-500 sm:block">{user?.name}</p>
      <button onClick={logout} className="ml-4 text-sm font-medium text-red-600">
        Logout
      </button>
    </header>
  )
}
