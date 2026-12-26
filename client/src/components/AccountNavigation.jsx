import { NavLink } from 'react-router-dom'
import {
  Heart,
  MapPin,
  Package,
  ShieldCheck,
  Star,
  UserRound,
} from 'lucide-react'

const links = [
  { to: '/account', label: 'My profile', Icon: UserRound, end: true },
  {
    to: '/privacy-security',
    label: 'Privacy & security',
    Icon: ShieldCheck,
  },
  { to: '/orders', label: 'Orders', Icon: Package },
  { to: '/addresses', label: 'Addresses', Icon: MapPin },
  { to: '/reviews', label: 'My reviews', Icon: Star },
  { to: '/wishlist', label: 'Wishlist', Icon: Heart },
]

export default function AccountNavigation() {
  return (
    <nav
      aria-label="Account settings"
      className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/95 p-2 shadow-sm backdrop-blur"
    >
      {links.map(({ to, label, Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
              isActive
                ? 'bg-slate-950 text-white shadow-sm'
                : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-800'
            }`
          }
        >
          <Icon size={16} aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
