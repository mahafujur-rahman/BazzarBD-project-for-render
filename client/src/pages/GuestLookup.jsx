import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z as zod } from 'zod'
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Hash,
  LoaderCircle,
  Mail,
  PackageCheck,
  PackageSearch,
  Phone,
  ShieldCheck,
  Truck,
} from 'lucide-react'
import { useTrackOrder } from '../hooks/useCheckout.js'

const schema = zod.object({
  orderNumber: zod.string().trim().min(1, 'Enter your order number'),
  email: zod.string().trim().email('Enter a valid email address')
    .transform((value) => value.toLowerCase()),
  phone: zod.string().trim().min(1, 'Enter the phone number used for checkout'),
})

const statusLabels = {
  out_for_delivery: 'Out for delivery',
}

function titleCase(value) {
  if (!value) return 'Pending'
  return statusLabels[value] || String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

function formatDate(value, includeTime = false) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(
    'en-BD',
    includeTime
      ? { dateStyle: 'medium', timeStyle: 'short' }
      : { day: 'numeric', month: 'short', year: 'numeric' },
  ).format(date)
}

function formatMoney(value, currency = 'BDT') {
  if (!Number.isFinite(Number(value))) return '—'
  return new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value))
}

function paymentMethodLabel(method) {
  return method === 'cod' ? 'Cash on delivery' : 'SSLCommerz'
}

function statusColor(status) {
  if (status === 'delivered' || status === 'completed') {
    return 'bg-emerald-100 text-emerald-800'
  }
  if (status === 'cancelled' || status === 'returned') {
    return 'bg-red-100 text-red-700'
  }
  return 'bg-sky-100 text-sky-800'
}

export default function GuestLookup() {
  const lookup = useTrackOrder()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema) })

  function submitLookup(values) {
    lookup.reset()
    lookup.mutate(values)
  }

  const order = lookup.data
  const history = order?.statusHistory || []

  return (
    <div className="relative min-h-[65vh] overflow-hidden bg-slate-50">
      <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top_left,_rgba(16,185,129,0.14),_transparent_34%),radial-gradient(circle_at_top_right,_rgba(14,165,233,0.10),_transparent_28%)]" />
      <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:py-16">
        <div className="mb-8 max-w-2xl animate-reveal">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Private order tracking
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl">
            Track your order
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
            Enter the order number and checkout contact details to see the latest delivery progress.
          </p>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
          <section className="order-card-enter rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_24px_70px_rgba(15,23,42,0.08)] sm:p-7">
            <div className="mb-6 flex items-center gap-3 border-b border-slate-100 pb-5">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
                <PackageSearch className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-bold text-slate-950">Order details</h2>
                <p className="mt-0.5 text-xs text-slate-500">All fields are required</p>
              </div>
            </div>

            <form
              onSubmit={handleSubmit(submitLookup)}
              className="space-y-5"
              noValidate
            >
              <label className="block">
                <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Hash className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  Order number
                </span>
                <input
                  {...register('orderNumber')}
                  autoComplete="off"
                  placeholder="e.g. BD-1234567890-A1B2C3D4"
                  aria-label="Order number"
                  aria-invalid={Boolean(errors.orderNumber)}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                />
                {errors.orderNumber && (
                  <span role="alert" className="mt-2 block text-xs font-medium text-red-600">
                    {errors.orderNumber.message}
                  </span>
                )}
              </label>

              <label className="block">
                <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Mail className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  Email
                </span>
                <input
                  {...register('email')}
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  aria-label="Email"
                  aria-invalid={Boolean(errors.email)}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                />
                {errors.email && (
                  <span role="alert" className="mt-2 block text-xs font-medium text-red-600">
                    {errors.email.message}
                  </span>
                )}
              </label>

              <label className="block">
                <span className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Phone className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  Phone number
                </span>
                <input
                  {...register('phone')}
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="01XXXXXXXXX"
                  aria-label="Phone number"
                  aria-invalid={Boolean(errors.phone)}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                />
                {errors.phone && (
                  <span role="alert" className="mt-2 block text-xs font-medium text-red-600">
                    {errors.phone.message}
                  </span>
                )}
              </label>

              <button
                type="submit"
                disabled={lookup.isPending}
                className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white shadow-lg shadow-emerald-700/20 transition hover:-translate-y-0.5 hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
              >
                {lookup.isPending ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Looking up order
                  </>
                ) : (
                  <>
                    Track Order
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            {lookup.isError && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                We couldn’t verify those details. Check them and try again.
              </div>
            )}

            <div className="mt-5 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              Contact details are used only to verify your order. Sensitive delivery information is not shown.
            </div>
          </section>

          {order ? (
            <div className="space-y-5">
              <section className="order-card-enter rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_24px_70px_rgba(15,23,42,0.08)] sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                      Order ID
                    </p>
                    <h2 className="mt-1 break-all text-xl font-bold text-slate-950 sm:text-2xl">
                      {order.orderNumber}
                    </h2>
                    {order.customer?.name && (
                      <p className="mt-2 text-sm text-slate-600">
                        Customer: <span className="font-semibold text-slate-800">{order.customer.name}</span>
                      </p>
                    )}
                  </div>
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sky-50 text-sky-700">
                    <PackageCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${statusColor(order.orderStatus)}`}>
                    {titleCase(order.orderStatus)}
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700">
                    Payment: {titleCase(order.paymentStatus)}
                  </span>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Payment method</p>
                    <p className="mt-1 text-sm font-bold text-slate-800">{paymentMethodLabel(order.paymentMethod)}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                      Estimated delivery
                    </p>
                    <p className="mt-1 text-sm font-bold text-slate-800">
                      {order.estimatedDelivery
                        ? `${formatDate(order.estimatedDelivery.from)} – ${formatDate(order.estimatedDelivery.to)}`
                        : 'Not available yet'}
                    </p>
                  </div>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-5">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                    Items in this order
                  </p>
                  <div className="space-y-3">
                    {order.items?.map((item, index) => (
                      <div
                        key={`${item.productName}-${index}`}
                        className="flex items-center gap-3 rounded-2xl border border-slate-100 p-3"
                      >
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt=""
                            className="size-14 shrink-0 rounded-xl bg-slate-100 object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="grid size-14 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-400">
                            <PackageSearch className="h-5 w-5" aria-hidden="true" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-800">{item.productName}</p>
                          <p className="mt-1 text-xs text-slate-500">Quantity: {item.quantity}</p>
                        </div>
                        <span className="shrink-0 text-sm font-bold text-slate-800">
                          {formatMoney(item.lineTotal, order.pricing?.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-5">
                  <span className="font-semibold text-slate-600">Total amount</span>
                  <span className="text-xl font-bold text-slate-950">
                    {formatMoney(order.pricing?.grandTotal, order.pricing?.currency)}
                  </span>
                </div>
              </section>

              <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_24px_70px_rgba(15,23,42,0.08)] sm:p-6">
                <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4">
                  <div className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Clock3 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-950">Order progress</h3>
                    <p className="text-xs text-slate-500">Full status history</p>
                  </div>
                </div>
                {history.length ? (
                  <ol aria-label="Order progress timeline" className="space-y-0">
                    {history.map((entry, index) => {
                      const isLatest = index === history.length - 1
                      return (
                        <li key={`${entry.status}-${entry.at}-${index}`} className="relative flex gap-3 pb-5 last:pb-0">
                          {index < history.length - 1 && (
                            <span aria-hidden="true" className="absolute left-[9px] top-5 h-full w-px bg-slate-200" />
                          )}
                          <span className={`relative z-10 mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${isLatest ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                            <CheckCircle2 className="size-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className={`text-sm font-bold ${isLatest ? 'text-emerald-800' : 'text-slate-700'}`}>
                              {titleCase(entry.status)}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {formatDate(entry.at, true) || 'Time unavailable'}
                            </p>
                          </div>
                        </li>
                      )
                    })}
                  </ol>
                ) : (
                  <p className="text-sm text-slate-500">
                    {titleCase(order.orderStatus)}
                    {order.createdAt ? ` · ${formatDate(order.createdAt, true)}` : ''}
                  </p>
                )}
              </section>
            </div>
          ) : (
            <aside className="rounded-3xl border border-slate-200/80 bg-white/70 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.05)] backdrop-blur sm:p-7">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 font-bold text-slate-900">Your order details stay private</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                We’ll show your order only after all three details match the same order.
              </p>
            </aside>
          )}
        </div>
      </div>
    </div>
  )
}
