import { Link } from 'react-router-dom'
import AccountNavigation from '../components/AccountNavigation.jsx'
import AccountPageShell from '../components/AccountPageShell.jsx'
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  ImageOff,
  Package,
  PackageCheck,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
  Truck,
  XCircle,
} from 'lucide-react'
import { useMyOrders } from '../hooks/useCheckout.js'
import { getOrderStatusLabel } from '../utils/orderStatus.js'

const orderStatusConfig = {
  pending: {
    label: 'Pending',
    icon: Clock3,
    classes: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  confirmed: {
    label: 'Confirmed',
    icon: CheckCircle2,
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  processing: {
    label: 'Ready to ship',
    icon: Package,
    classes: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  shipped: {
    label: 'Handed over to courier',
    icon: Truck,
    classes: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  },
  out_for_delivery: {
    label: 'Ready for delivery',
    icon: Truck,
    classes: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  delivered: {
    label: 'Delivered',
    icon: PackageCheck,
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  completed: {
    label: 'Order completed',
    icon: PackageCheck,
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  cancelled: {
    label: 'Cancelled',
    icon: XCircle,
    classes: 'bg-red-50 text-red-700 border-red-200',
  },
  returned: {
    label: 'Returned',
    icon: RotateCcw,
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
  },
}

function statusConfig(status, paymentMethod, paymentStatus, returnRequest) {
  if (returnRequest?.status === 'requested') {
    return {
      label: 'Return request submitted',
      icon: RotateCcw,
      classes: 'bg-amber-50 text-amber-800 border-amber-200',
    }
  }
  if (returnRequest?.status === 'approved') {
    return {
      label: paymentStatus === 'refunded'
        ? 'Return approved · refund completed'
        : 'Return approved · refund pending',
      icon: RotateCcw,
      classes: 'bg-violet-50 text-violet-800 border-violet-200',
    }
  }
  if (returnRequest?.status === 'rejected') {
    return {
      label: 'Return request rejected',
      icon: XCircle,
      classes: 'bg-red-50 text-red-700 border-red-200',
    }
  }
  return {
    ...(orderStatusConfig[status] || {
      icon: Package,
      classes: 'bg-slate-100 text-slate-700 border-slate-200',
    }),
    label: getOrderStatusLabel(status, paymentMethod, paymentStatus),
  }
}

function paymentStatusClasses(status) {
  if (status === 'paid') return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  if (status === 'failed') return 'border-red-200 bg-red-50 text-red-700'
  if (status === 'refunded') return 'border-slate-200 bg-slate-100 text-slate-700'
  return 'border-amber-200 bg-amber-50 text-amber-700'
}

function paymentMethodLabel(method) {
  if (method === 'cod') return 'Cash on delivery'
  if (method === 'sslcommerz') return 'SSLCommerz'
  return 'Not available'
}

function formatDate(value) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-BD', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export default function OrderHistory() {
  const { data: orders = [], isLoading, isError } = useMyOrders()
  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50/70">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
          <AccountNavigation />
          <div className="mt-8 h-9 w-48 animate-pulse rounded-lg bg-slate-200" />
          <div className="mt-8 grid gap-4">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="h-5 w-40 rounded bg-slate-200" />
                <div className="mt-5 h-24 rounded-xl bg-slate-100" />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }
  if (isError) {
    return (
      <div className="min-h-screen bg-slate-50/70">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
          <AccountNavigation />
          <section className="mt-10 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-red-50 text-red-600">
              <XCircle size={28} />
            </span>
            <h1 className="mt-4 text-2xl font-black text-slate-900">
              Unable to load orders
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Please refresh the page and try again.
            </p>
          </section>
        </div>
      </div>
    )
  }

  const activeOrderCount = orders.filter(
    (order) => !['cancelled', 'returned', 'delivered', 'completed'].includes(order.orderStatus),
  ).length
  const deliveredOrderCount = orders.filter(
    (order) => ['delivered', 'completed'].includes(order.orderStatus),
  ).length
  const metrics = [
    { label: 'Total orders', value: orders.length, icon: ReceiptText, tone: 'bg-emerald-50 text-emerald-700' },
    { label: 'In progress', value: activeOrderCount, icon: Truck, tone: 'bg-sky-50 text-sky-700' },
    { label: 'Delivered', value: deliveredOrderCount, icon: BadgeCheck, tone: 'bg-violet-50 text-violet-700' },
  ]

  return (
    <AccountPageShell
      eyebrow="Your purchases"
      title="My orders"
      description="Track deliveries, review payment status, and revisit every order in one place."
      icon={ReceiptText}
      maxWidth="max-w-5xl"
      action={
        <Link
          to="/products"
          className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-xl border border-white/20 bg-white/10 px-4 text-sm font-bold text-white backdrop-blur transition hover:bg-white/15 sm:self-auto"
        >
          <ShoppingBag size={17} aria-hidden="true" />
          Continue shopping
        </Link>
      }
    >
        <div className="grid gap-3 sm:grid-cols-3">
          {metrics.map(({ label, value, icon: Icon, tone }) => (
            <div key={label} className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}>
                <Icon size={19} aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold text-slate-500">{label}</p>
                <p className="mt-0.5 text-xl font-black tracking-tight text-slate-950">{value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mb-5 mt-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-emerald-600">
              Order history
            </p>
            <h2 className="mt-1 text-2xl font-black text-slate-950">
              {orders.length} {orders.length === 1 ? 'order' : 'orders'}
            </h2>
          </div>
        </div>

        {!orders.length ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-sm sm:py-16">
            <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
              <ShoppingBag size={30} aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-xl font-black text-slate-900">
              Your order history is empty
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              Explore the collection and place your first order. It will appear
              here with all delivery and payment details.
            </p>
            <Link
              to="/products"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:-translate-y-0.5 hover:bg-emerald-700"
            >
              Start shopping <ArrowRight size={17} />
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {orders.map((order, index) => {
              const status = statusConfig(
                order.orderStatus,
                order.paymentMethod,
                order.paymentStatus,
                order.returnRequest,
              )
              const StatusIcon = status.icon
              const orderItems = order.items || []
              const itemCount = (order.items || []).reduce(
                (count, item) => count + Number(item.quantity || 0),
                0,
              )
              const paymentStatus = String(order.paymentStatus || 'pending').toLowerCase()
              const paymentStatusLabel =
                paymentStatus.charAt(0).toUpperCase() + paymentStatus.slice(1)

              return (
                <article
                  key={order._id}
                  className="order-card-enter group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_14px_45px_rgba(15,23,42,0.055)] transition duration-300 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-xl hover:shadow-emerald-900/10"
                  style={{ animationDelay: `${index * 70}ms` }}
                >
                  <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-emerald-400 to-teal-600 opacity-0 transition group-hover:opacity-100" />
                  <div className="relative p-4 sm:p-6">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 transition group-hover:bg-emerald-600 group-hover:text-white">
                          <Package size={21} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">
                            Order number
                          </p>
                          <p className="mt-1 truncate text-base font-black text-slate-950 sm:text-lg">
                            {order.orderNumber}
                          </p>
                          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500">
                            <span className="inline-flex items-center gap-1.5">
                              <CalendarDays size={13} aria-hidden="true" />
                              {formatDate(order.createdAt)}
                            </span>
                            {itemCount > 0 && (
                              <span className="inline-flex items-center gap-1.5">
                                <Package size={13} aria-hidden="true" />
                                {itemCount} {itemCount === 1 ? 'item' : 'items'}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-black ${status.classes}`}>
                          <StatusIcon size={14} aria-hidden="true" />
                          {status.label}
                        </span>
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${paymentStatusClasses(paymentStatus)}`}>
                          <CreditCard size={13} aria-hidden="true" />
                          {paymentStatusLabel}
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 lg:grid-cols-[minmax(0,1fr)_230px]">
                      <div className="min-w-0">
                        <p className="mb-3 text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">
                          Items in this order
                        </p>
                        {orderItems.length ? (
                          <div className="space-y-3">
                            {orderItems.slice(0, 2).map((item, itemIndex) => (
                              <div
                                key={`${item.variantId || item.product || item.productName || 'item'}-${itemIndex}`}
                                className="flex min-w-0 items-center gap-3"
                              >
                                {item.image?.url ? (
                                  <img
                                    src={item.image.url}
                                    alt={item.productName || 'Order item'}
                                    width="48"
                                    height="48"
                                    loading="lazy"
                                    className="size-12 shrink-0 rounded-xl border border-slate-100 object-cover"
                                  />
                                ) : (
                                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-400">
                                    <ImageOff size={19} aria-hidden="true" />
                                  </span>
                                )}
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-bold text-slate-800">
                                    {item.productName || 'Product'}
                                  </p>
                                  <p className="mt-0.5 text-xs text-slate-500">
                                    Qty {item.quantity}
                                    {item.unitPrice != null && ` · ৳${item.unitPrice} each`}
                                  </p>
                                </div>
                              </div>
                            ))}
                            {orderItems.length > 2 && (
                              <p className="pl-1 text-xs font-bold text-emerald-700">
                                +{orderItems.length - 2} more {orderItems.length - 2 === 1 ? 'product' : 'products'}
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-sm text-slate-500">Order item details unavailable.</p>
                        )}
                      </div>

                      <aside className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">
                            Payment method
                          </p>
                          <p className="mt-1 text-sm font-bold text-slate-700">
                            {paymentMethodLabel(order.paymentMethod)}
                          </p>
                          <div className="my-3 border-t border-dashed border-slate-200" />
                          <p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">
                            Order total
                          </p>
                          <p className="mt-1 text-2xl font-black tracking-tight text-slate-950">
                            ৳{order.pricing?.grandTotal ?? 0}
                          </p>
                        </div>
                        <Link
                          to={`/orders/${order._id}`}
                          className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-black text-emerald-800 shadow-sm ring-1 ring-slate-200 transition hover:bg-emerald-700 hover:text-white hover:ring-emerald-700"
                        >
                          Track order
                          <ArrowRight size={16} aria-hidden="true" />
                        </Link>
                      </aside>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
    </AccountPageShell>
  )
}
