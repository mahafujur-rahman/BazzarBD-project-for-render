import { Link, Outlet, useLocation } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import CheckoutLoginProvider from './CheckoutLoginProvider.jsx'
import Footer from './Footer.jsx'
import Navbar from './Navbar.jsx'

export default function PublicLayout() {
  const { user } = useAuth()
  const { pathname } = useLocation()

  const showVerificationReminder =
    user?.role === 'customer' &&
    user.email &&
    !user.emailVerified &&
    pathname !== '/verify-email'

  return (
    <CheckoutLoginProvider>
      <div className="min-h-screen overflow-x-hidden bg-slate-50 text-slate-900">
        <Navbar />
        {showVerificationReminder && (
          <aside
            aria-label="Email verification reminder"
            className="border-b border-amber-200 bg-amber-50"
          >
            <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-2 text-sm text-amber-950">
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  Verify your email before you can check out or place an order.
                </span>
              </p>
              <Link
                to="/verify-email"
                state={{ email: user.email }}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-amber-300 bg-white px-3 text-xs font-bold text-amber-900 transition hover:bg-amber-100 sm:self-auto"
              >
                <MailCheck className="h-3.5 w-3.5" />
                Verify email
              </Link>
            </div>
          </aside>
        )}
        <main className="relative isolate min-h-[calc(100vh-160px)] bg-slate-50">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-96 bg-[radial-gradient(circle_at_15%_0%,rgba(16,185,129,0.12),transparent_36%),radial-gradient(circle_at_88%_8%,rgba(14,165,233,0.08),transparent_32%)]"
          />
          <div className="relative z-10">
            <Outlet />
          </div>
        </main>
        <Footer />
      </div>
    </CheckoutLoginProvider>
  )
}
