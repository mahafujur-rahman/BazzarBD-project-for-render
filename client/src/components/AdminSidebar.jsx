import { Link, NavLink } from 'react-router-dom'
import {
  Boxes,
  FolderTree,
  LayoutDashboard,
  Package,
  Receipt,
  Settings,
  Star,
  Ticket,
  ShoppingCart,
  Users,
  X,
  Store,
} from 'lucide-react'

const links = [
  ['/admin', LayoutDashboard, 'Dashboard'],
  ['/admin/products', Package, 'Products'],
  ['/admin/categories', FolderTree, 'Categories'],
  ['/admin/orders', ShoppingCart, 'Orders'],
  ['/admin/customers', Users, 'Customers'],
  ['/admin/inventory', Boxes, 'Inventory'],
  ['/admin/payments', Receipt, 'Payments'],
  ['/admin/settings', Settings, 'Settings'],
  ['/admin/reviews', Star, 'Reviews'],
  ['/admin/coupons', Ticket, 'Coupons'],
]

export default function AdminSidebar({ open, onClose }) {
  return (
    <>
      {open && (
        <button
          aria-label="Close admin menu"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
        />
      )}
      <aside
        id="admin-navigation"
        className={`fixed inset-y-0 left-0 z-50 w-72 transform border-r border-slate-800 bg-slate-950 text-slate-100 shadow-[16px_0_40px_rgba(15,23,42,0.12)] transition sm:w-64 md:w-20 md:translate-x-0 lg:w-64 ${
          open ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5 md:justify-center md:px-2 lg:justify-between lg:px-5">
          <Link to="/admin" className="flex items-center gap-2 text-lg font-bold" aria-label="BazaarBD Admin home">
            <Store aria-hidden="true" />
            <span className="md:hidden lg:inline">BazaarBD Admin</span>
          </Link>
          <button onClick={onClose} className="md:hidden" aria-label="Close menu">
            <X />
          </button>
        </div>
        <nav className="space-y-1 px-3 md:px-2 lg:px-3" aria-label="Admin navigation">
          {links.map(([to, Icon, label]) => (
            <NavLink
              key={to}
              to={to}
              aria-label={label}
              end={to === '/admin'}
              onClick={onClose}
              title={label}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition md:justify-center md:px-2 lg:justify-start lg:px-3 ${
                  isActive ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/20' : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`
              }
            >
              <Icon size={18} aria-hidden="true" />
              <span className="md:hidden lg:inline">{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  )
}
