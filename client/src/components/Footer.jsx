import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  CreditCard,
  Facebook,
  Linkedin,
  Mail,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
} from 'lucide-react'
import { developerProfile } from '../config/site.js'

export default function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="relative overflow-hidden bg-slate-950 px-4 text-slate-300">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/70 to-transparent" />
      <div className="absolute -right-32 -top-32 size-80 rounded-full bg-emerald-500/10 blur-3xl" />
      <div className="relative mx-auto max-w-7xl pb-6 pt-14 sm:pt-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.35fr_.65fr_.65fr_1fr]">
          <div className="max-w-sm">
            <Link
              to="/"
              className="group inline-flex items-center gap-3 text-xl font-black tracking-tight text-white"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20 transition group-hover:-rotate-3">
                <Store size={21} />
              </span>
              Bazaar<span className="-ml-3 text-emerald-400">BD</span>
            </Link>
            <p className="mt-5 text-sm leading-7 text-slate-400">
              Thoughtful products, honest BDT prices, and reliable delivery
              across Bangladesh—all in one modern marketplace.
            </p>
            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs font-bold text-emerald-300">
              <MapPin size={14} />
              Proudly serving Bangladesh
            </div>
          </div>

          <div>
            <p className="text-sm font-black uppercase tracking-[0.16em] text-white">
              Shop
            </p>
            <nav className="mt-5 grid gap-3 text-sm" aria-label="Footer shop">
              <Link
                to="/products"
                className="group flex items-center gap-2 transition hover:text-emerald-300"
              >
                <ShoppingBag size={15} />
                All products
              </Link>
              <Link
                to="/products"
                className="group flex items-center gap-2 transition hover:text-emerald-300"
              >
                <Package size={15} />
                New arrivals
              </Link>
              <Link
                to="/cart"
                className="group flex items-center gap-2 transition hover:text-emerald-300"
              >
                <ShoppingBag size={15} />
                Your cart
              </Link>
            </nav>
          </div>

          <div>
            <p className="text-sm font-black uppercase tracking-[0.16em] text-white">
              Account
            </p>
            <nav className="mt-5 grid gap-3 text-sm" aria-label="Footer account">
              <Link
                to="/login"
                className="transition hover:text-emerald-300"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="transition hover:text-emerald-300"
              >
                Create account
              </Link>
              <Link
                to="/track-order"
                className="transition hover:text-emerald-300"
              >
                Track your order
              </Link>
            </nav>
          </div>

          <div>
            <p className="text-sm font-black uppercase tracking-[0.16em] text-white">
              Shopping with confidence
            </p>
            <div className="mt-5 grid gap-3">
              <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
                <Truck size={18} className="mt-0.5 shrink-0 text-emerald-400" />
                <div>
                  <p className="text-sm font-bold text-white">Nationwide delivery</p>
                  <p className="mt-1 text-xs leading-5 text-slate-400">
                    Convenient delivery across Bangladesh
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
                <CreditCard
                  size={18}
                  className="mt-0.5 shrink-0 text-emerald-400"
                />
                <div>
                  <p className="text-sm font-bold text-white">Flexible payment</p>
                  <p className="mt-1 text-xs leading-5 text-slate-400">
                    Cash on Delivery or SSLCommerz
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {currentYear} BazaarBD. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-5">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-400" />
              Secure shopping
            </span>
            <Link
              to="/products"
              className="group inline-flex items-center gap-1 text-slate-400 transition hover:text-white"
            >
              Start shopping
              <ArrowUpRight
                size={14}
                className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              />
            </Link>
          </div>
        </div>
        {(developerProfile.name ||
          developerProfile.portfolioUrl ||
          developerProfile.linkedinUrl ||
          developerProfile.facebookUrl ||
          developerProfile.email) && (
          <div className="mt-5 flex flex-col gap-3 border-t border-white/5 pt-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            {developerProfile.name && (
              <p>
                Developed by{' '}
                {developerProfile.portfolioUrl ? (
                  <a
                    href={developerProfile.portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    {developerProfile.name}
                  </a>
                ) : (
                  developerProfile.name
                )}
              </p>
            )}
            <nav aria-label="Developer contact" className="flex items-center gap-3">
              {developerProfile.linkedinUrl && (
                <a href={developerProfile.linkedinUrl} target="_blank" rel="noopener noreferrer" aria-label="Developer on LinkedIn" title="LinkedIn" className="transition hover:text-emerald-300">
                  <Linkedin size={15} />
                </a>
              )}
              {developerProfile.facebookUrl && (
                <a href={developerProfile.facebookUrl} target="_blank" rel="noopener noreferrer" aria-label="Developer on Facebook" title="Facebook" className="transition hover:text-emerald-300">
                  <Facebook size={15} />
                </a>
              )}
              {developerProfile.email && (
                <a href={`mailto:${developerProfile.email}`} aria-label="Email the developer" title="Email" className="transition hover:text-emerald-300">
                  <Mail size={15} />
                </a>
              )}
            </nav>
          </div>
        )}
      </div>
    </footer>
  )
}
