import { Link, useLocation } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  MailCheck,
  PackageCheck,
  ShoppingBag,
} from 'lucide-react'

export default function OrderSuccess() {
  const { state } = useLocation()
  const order = state?.order

  return (
    <div className="relative isolate overflow-hidden px-4 py-10 sm:px-6 sm:py-16">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 h-[32rem] bg-[radial-gradient(circle_at_50%_0%,rgba(16,185,129,0.16),transparent_62%)]"
      />
      <div
        aria-hidden="true"
        className="absolute -left-24 top-40 -z-10 size-72 rounded-full bg-emerald-100/60 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -right-24 top-16 -z-10 size-72 rounded-full bg-sky-100/60 blur-3xl"
      />

      <section className="mx-auto max-w-3xl">
        <div className="overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white/95 shadow-[0_30px_80px_-35px_rgba(15,23,42,0.35)] backdrop-blur">
          <div className="relative bg-slate-950 px-6 py-10 text-center text-white sm:px-10 sm:py-12">
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(52,211,153,0.22),transparent_58%)]"
            />
            <div className="relative">
              <div className="mx-auto grid size-20 place-items-center rounded-[1.75rem] border border-emerald-300/20 bg-emerald-400/10 text-emerald-300 shadow-2xl shadow-emerald-950/50">
                <CheckCircle2 size={42} strokeWidth={1.8} aria-hidden="true" />
              </div>
              <p className="mt-6 text-xs font-black uppercase tracking-[0.28em] text-emerald-300">
                Order confirmed
              </p>
              <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
                Thank you for your order
              </h1>
              <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">
                Your order has been received and is now being prepared.
              </p>
            </div>
          </div>

          <div className="px-5 py-6 sm:px-10 sm:py-8">
            {order?.orderNumber && (
              <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-emerald-700 shadow-sm">
                    <PackageCheck size={22} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Order number
                    </p>
                    <p className="mt-1 text-lg font-black text-slate-900">
                      {order.orderNumber}
                    </p>
                  </div>
                </div>
                <span className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-extrabold text-emerald-800">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  Received
                </span>
              </div>
            )}

            <div className="mt-5 space-y-3">
              {order?.receiptEmailStatus === 'sent' && order.customerSnapshot?.email && (
                <div
                  role="status"
                  className="flex gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"
                >
                  <MailCheck className="mt-0.5 size-5 shrink-0 text-emerald-700" aria-hidden="true" />
                  <p className="leading-6">
                    Your PDF order receipt was emailed to{' '}
                    <strong className="break-all">{order.customerSnapshot.email}</strong>.
                  </p>
                </div>
              )}

              {order?.receiptEmailStatus === 'failed' && (
                <div
                  role="alert"
                  className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950"
                >
                  Your order was placed, but the receipt email could not be delivered.
                </div>
              )}

              {state?.guestAccessToken && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm font-bold text-slate-900">
                    Save your guest access token
                  </p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    You’ll need this token to look up your order.
                  </p>
                  <code className="mt-3 block break-all rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                    {state.guestAccessToken}
                  </code>
                </div>
              )}
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link
                to="/products"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 text-sm font-extrabold text-white shadow-lg shadow-emerald-600/20 transition hover:-translate-y-0.5 hover:bg-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-200"
              >
                <ShoppingBag size={18} aria-hidden="true" />
                Continue shopping
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              {state?.guestAccessToken && (
                <Link
                  to="/track-order"
                  className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-6 text-sm font-bold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-slate-200"
                >
                  Track this order
                </Link>
              )}
            </div>
          </div>
        </div>

        <p className="mt-6 text-center text-xs leading-5 text-slate-500">
          Need help? Keep your order number handy when contacting support.
        </p>
      </section>
    </div>
  )
}
