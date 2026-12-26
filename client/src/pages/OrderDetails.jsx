import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  Check,
  Circle,
  Clock3,
  CreditCard,
  MapPin,
  PackageCheck,
  Truck,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import AccountNavigation from '../components/AccountNavigation.jsx'
import ReviewForm from '../components/ReviewForm.jsx'
import { useCancelOrder, useOrder } from '../hooks/useCheckout.js'
import { useMyReviews } from '../hooks/useReviews.js'
import {
  getOrderStatusLabel,
  ORDER_TRACKING_STAGES,
} from '../utils/orderStatus.js'

function formatDateTime(value) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-BD', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function findHistoryEntry(history, status) {
  for (let index = history.length - 1; index >= 0; index -= 1) {
    if (history[index].status === status) return history[index]
  }
  return null
}

function estimateDelivery(order) {
  const { estimatedDaysMin, estimatedDaysMax } = order.deliverySnapshot || {}
  if (
    !Number.isFinite(Number(estimatedDaysMin)) ||
    !Number.isFinite(Number(estimatedDaysMax)) ||
    !order.createdAt
  ) {
    return 'Not available'
  }

  const start = new Date(order.createdAt)
  if (Number.isNaN(start.getTime())) return 'Not available'
  const earliest = new Date(start)
  const latest = new Date(start)
  earliest.setDate(earliest.getDate() + Number(estimatedDaysMin))
  latest.setDate(latest.getDate() + Number(estimatedDaysMax))
  const formatter = new Intl.DateTimeFormat('en-BD', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  return `${formatter.format(earliest)} – ${formatter.format(latest)}`
}

export default function OrderDetails() {
  const { id } = useParams()
  const [returnReason, setReturnReason] = useState('')
  const { data: order, isLoading, isError } = useOrder(id)
  const cancel = useCancelOrder()
  const reviewsQuery = useMyReviews()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-5xl">
          <AccountNavigation />
          <p className="mt-7 text-sm font-medium text-slate-600" role="status">
            Loading order details...
          </p>
          <div className="mt-5 animate-pulse space-y-4">
            <div className="h-36 rounded-3xl bg-slate-200" />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((item) => (
                <div key={item} className="h-24 rounded-2xl bg-slate-200" />
              ))}
            </div>
            <div className="h-72 rounded-3xl bg-white" />
          </div>
        </div>
      </div>
    )
  }
  if (isError || !order) {
    return (
      <div className="min-h-[65vh] bg-slate-50 px-4 py-8 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-5xl">
          <AccountNavigation />
          <section className="mt-8 rounded-3xl border border-red-200 bg-white p-8 text-center shadow-sm">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-red-50 text-red-600">
              <XCircle size={25} aria-hidden="true" />
            </span>
            <h1 className="mt-4 text-xl font-black text-slate-950">Order not found</h1>
            <p className="mt-2 text-sm text-slate-500" role="alert">
              We couldn’t load this order. Check your order list and try again.
            </p>
            <Link
              to="/orders"
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white transition hover:bg-emerald-800"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              Back to orders
            </Link>
          </section>
        </div>
      </div>
    )
  }

  const history = order.statusHistory || []
  const terminalStatus = ['cancelled', 'returned'].includes(order.orderStatus)
  const latestEntry = history.at(-1)
  const previousStatus = latestEntry?.previousStatus ||
    history.at(-2)?.status ||
    'pending'
  const timelineStatus = terminalStatus ? previousStatus : order.orderStatus
  const currentStageIndex = ORDER_TRACKING_STAGES.indexOf(timelineStatus)
  const paymentStatus = String(order.paymentStatus || 'pending').toLowerCase()
  const paymentStatusLabel =
    paymentStatus.charAt(0).toUpperCase() + paymentStatus.slice(1)
  const paymentStatusTone = paymentStatus === 'paid'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
    : paymentStatus === 'failed'
      ? 'border-red-200 bg-red-50 text-red-700'
      : 'border-amber-200 bg-amber-50 text-amber-800'
  const paymentMethodLabel = order.paymentMethod === 'cod'
    ? 'Cash on delivery'
    : 'SSLCommerz prepaid'

  return (
    <div className="min-h-screen bg-slate-50/80 px-4 py-7 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <div className="mb-5">
          <AccountNavigation />
        </div>
        <header className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-emerald-950 to-teal-800 p-6 text-white shadow-xl shadow-emerald-950/10 sm:p-8">
          <div className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-emerald-300/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 left-1/3 size-64 rounded-full bg-sky-300/10 blur-3xl" />
          <div className="relative">
            <div className="flex flex-wrap items-start justify-between gap-5">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-xs font-black uppercase tracking-[0.15em] text-emerald-200">
                  <PackageCheck size={14} aria-hidden="true" />
                  Order tracking
                </p>
                <h1 className="mt-4 break-words text-2xl font-black tracking-tight sm:text-3xl">
                  {order.orderNumber}
                </h1>
                <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-emerald-100/80">
                  <CalendarDays size={14} aria-hidden="true" />
                  Placed {formatDateTime(order.createdAt)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-black backdrop-blur">
                  <Truck size={14} aria-hidden="true" />
                  {getOrderStatusLabel(order.orderStatus, order.paymentMethod, order.paymentStatus)}
                </span>
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-black ${paymentStatusTone}`}>
                  <CreditCard size={14} aria-hidden="true" />
                  {paymentStatusLabel}
                </span>
              </div>
            </div>
          </div>
        </header>

        <section aria-label="Order and payment information" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Order total', value: `৳${order.pricing?.grandTotal ?? 0}`, icon: CreditCard, tone: 'bg-emerald-50 text-emerald-700' },
            { label: 'Payment method', value: paymentMethodLabel, icon: CreditCard, tone: 'bg-sky-50 text-sky-700' },
            { label: 'Payment status', value: paymentStatusLabel, icon: BadgeCheck, tone: paymentStatus === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700' },
            { label: 'Estimated delivery', value: estimateDelivery(order), icon: Truck, tone: 'bg-violet-50 text-violet-700' },
          ].map(({ label, value, icon: Icon, tone }) => (
            <div key={label} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
              <span className={`grid size-9 place-items-center rounded-xl ${tone}`}>
                <Icon size={17} aria-hidden="true" />
              </span>
              <p className="mt-3 text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">
                {label}
              </p>
              <p className="mt-1 break-words text-sm font-black text-slate-900">
                {value}
              </p>
            </div>
          ))}
        </section>

        <section aria-labelledby="order-items-heading" className="mt-4 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
            <div>
              <h2 id="order-items-heading" className="text-lg font-black text-slate-950">
                Products in this order
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {(order.items || []).length} {(order.items || []).length === 1 ? 'product' : 'products'}
              </p>
            </div>
            <PackageCheck size={20} className="text-emerald-700" aria-hidden="true" />
          </div>
          <div className="divide-y divide-slate-100 px-5 sm:px-6">
            {(order.items || []).map((item, index) => (
              <div key={`${item.variantId}-${index}`} className="flex items-center gap-3 py-4 sm:gap-4">
                {item.image?.url ? (
                  <img
                    src={item.image.url}
                    alt={item.productName}
                    width="64"
                    height="64"
                    loading="lazy"
                    className="size-14 shrink-0 rounded-2xl border border-slate-100 object-cover sm:size-16"
                  />
                ) : (
                  <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-400 sm:size-16">
                    <PackageCheck size={22} aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-black text-slate-900 sm:text-base">
                    {item.productName}
                  </p>
                  {item.attributes?.length > 0 && (
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {item.attributes.map((attribute) => `${attribute.name}: ${attribute.value}`).join(' · ')}
                    </p>
                  )}
                  <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">
                    Qty {item.quantity} · ৳{item.unitPrice} each
                  </p>
                </div>
                <p className="shrink-0 text-sm font-black text-slate-950 sm:text-base">
                  ৳{item.lineTotal}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="tracking-timeline-heading" className="mt-4 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
          <div className="flex items-start gap-3 border-b border-slate-100 bg-gradient-to-r from-emerald-50/70 to-white px-5 py-5 sm:px-6">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-emerald-800">
              <Truck size={21} aria-hidden="true" />
            </span>
            <div className="pt-0.5">
              <h2 id="tracking-timeline-heading" className="text-lg font-black text-slate-950">
                Delivery progress
              </h2>
              <p className="mt-1 text-sm leading-5 text-slate-500">
                Follow your order through each delivery stage.
              </p>
            </div>
          </div>

          <ol className="px-5 py-6 sm:px-7">
            {ORDER_TRACKING_STAGES.map((status, index) => {
              const entry = findHistoryEntry(history, status)
              const complete = terminalStatus
                ? index <= currentStageIndex
                : index < currentStageIndex
              const active = !terminalStatus && index === currentStageIndex
              const StageIcon = complete ? Check : active ? Clock3 : Circle
              return (
                <li key={status} className="relative flex gap-4 pb-8 last:pb-0" aria-current={active ? 'step' : undefined}>
                  {index < ORDER_TRACKING_STAGES.length - 1 && (
                    <span className={`absolute left-[15px] top-8 h-[calc(100%-1rem)] w-0.5 ${complete ? 'bg-emerald-500' : 'bg-slate-200'}`} aria-hidden="true" />
                  )}
                  <span className={`relative z-10 grid size-8 shrink-0 place-items-center rounded-full ${
                    complete ? 'bg-emerald-600 text-white'
                      : active ? 'border-2 border-emerald-600 bg-emerald-50 text-emerald-700'
                        : 'border border-slate-300 bg-white text-slate-400'
                  }`}>
                    <StageIcon size={16} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className={`text-sm font-black ${active ? 'text-emerald-800' : complete ? 'text-slate-900' : 'text-slate-400'}`}>
                        {getOrderStatusLabel(status, order.paymentMethod, order.paymentStatus)}
                        {active && (
                          <span className="ml-2 inline-flex rounded-full bg-emerald-100 px-2 py-0.5 align-middle text-[9px] font-black uppercase tracking-wide text-emerald-800">
                            Current
                          </span>
                        )}
                      </p>
                      <p className={`text-xs font-semibold ${complete || active ? 'text-slate-500' : 'text-slate-400'}`}>
                        {entry ? formatDateTime(entry.at) : complete ? 'Completed' : active ? 'In progress' : 'Upcoming'}
                      </p>
                    </div>
                    {entry?.note && (
                      <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-sm leading-5 text-slate-600">
                        {entry.note}
                      </p>
                    )}
                  </div>
                </li>
              )
            })}
            {terminalStatus && (
              <li className="relative flex gap-4">
                <span className={`grid size-8 shrink-0 place-items-center rounded-full text-white ${order.orderStatus === 'cancelled' ? 'bg-red-600' : 'bg-slate-700'}`}>
                  <XCircle size={16} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className={`text-sm font-black ${order.orderStatus === 'cancelled' ? 'text-red-700' : 'text-slate-900'}`}>
                      {getOrderStatusLabel(order.orderStatus)}
                    </p>
                    <p className="text-xs text-slate-500">{formatDateTime(latestEntry?.at)}</p>
                  </div>
                  {latestEntry?.note && (
                    <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-sm leading-5 text-slate-600">
                      {latestEntry.note}
                    </p>
                  )}
                </div>
              </li>
            )}
          </ol>
        </section>

        {order.tracking?.trackingNumber && (
          <section aria-label="Shipment tracking" className="mt-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700">
                <MapPin size={19} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-black text-slate-950">Courier tracking</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Your shipment has been handed over for delivery.
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {order.tracking.carrier && (
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Carrier
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-800">
                    {order.tracking.carrier}
                  </p>
                </div>
              )}
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Tracking number
                </p>
                <p className="mt-1 break-all font-mono text-sm font-bold text-slate-800">
                  {order.tracking.trackingNumber}
                </p>
              </div>
            </div>
          </section>
        )}

        {['delivered', 'completed'].includes(order.orderStatus) && (
          <section aria-labelledby="product-reviews-heading" className="mt-4 space-y-4">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <h2 id="product-reviews-heading" className="text-lg font-black text-slate-950">
                Product reviews
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Share your experience with products from this order.
              </p>
              {reviewsQuery.isLoading && (
                <p role="status" className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                  Checking your review history...
                </p>
              )}
              {reviewsQuery.isError && (
                <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  Unable to check review eligibility. Please refresh and try again.
                </p>
              )}
              {!reviewsQuery.isLoading && !reviewsQuery.isError && (() => {
                const currentOrderReviews = (reviewsQuery.data || []).filter(
                  (review) => String(review.order?._id || review.order) ===
                    String(order._id),
                )
                const byProduct = new Map(currentOrderReviews.map((review) => [
                  String(review.product?._id || review.product), review,
                ]))
                const uniqueItems = [...new Map(order.items.map((item) => [
                  String(item.product), item,
                ])).values()]
                return (
                  <div className="mt-4 space-y-3">
                    {uniqueItems.map((item) => {
                      const existing = byProduct.get(String(item.product))
                      return existing ? (
                        <div
                          key={String(item.product)}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4"
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              Review for {item.productName}
                            </p>
                            <p className="mt-1 text-xs text-slate-600">
                              Your review is {existing.status}.
                            </p>
                          </div>
                          <span className="rounded-full bg-white px-3 py-1 text-xs font-black capitalize text-emerald-800">
                            {existing.status}
                          </span>
                        </div>
                      ) : (
                        <ReviewForm
                          key={String(item.product)}
                          productId={item.product}
                          orderId={order._id}
                        />
                      )
                    })}
                  </div>
                )
              })()}
            </div>
          </section>
        )}
        {['delivered', 'completed'].includes(order.orderStatus) &&
          order.paymentStatus === 'paid' &&
          !order.returnRequest?.status && (
            <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-black text-slate-950">Request a return</h2>
              <p className="mt-1 text-sm text-slate-500">
                Submit your return request for admin review.
              </p>
              <label className="mt-4 block text-sm font-semibold text-slate-700">
                Reason
                <textarea
                  value={returnReason}
                  onChange={(event) => setReturnReason(event.target.value)}
                  maxLength={500}
                  rows={3}
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 font-normal"
                />
              </label>
              <button
                type="button"
                onClick={() => cancel.mutate({
                  id,
                  action: 'return',
                  reason: returnReason,
                }, {
                  onSuccess: () => {
                    setReturnReason('')
                    toast.success('Return request submitted')
                  },
                  onError: (error) => toast.error(
                    error.response?.data?.message ||
                      'Unable to submit return request',
                  ),
                })}
                disabled={cancel.isPending}
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-bold text-amber-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <XCircle size={16} aria-hidden="true" />
                {cancel.isPending ? 'Submitting...' : 'Submit return request'}
              </button>
            </section>
          )}
        {order.returnRequest?.status && (
          <section
            role="status"
            className="mt-5 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Return status
            </p>
            <p className="mt-2 text-sm font-black text-slate-950">
              {order.returnRequest.status === 'requested'
                ? 'Return request submitted'
                : order.returnRequest.status === 'approved'
                  ? order.paymentStatus === 'refunded'
                    ? 'Return approved — refund completed'
                    : 'Return approved — refund pending'
                  : 'Return request rejected'}
            </p>
            {order.returnRequest.reviewNote && (
              <p className="mt-2 text-sm text-slate-600">
                {order.returnRequest.reviewNote}
              </p>
            )}
          </section>
        )}
        {['pending', 'confirmed', 'processing'].includes(order.orderStatus) && (
          <button
            onClick={() => cancel.mutate(id, {
              onSuccess: () => toast.success('Order cancelled successfully'),
              onError: (error) => toast.error(
                error.response?.data?.message || 'Unable to cancel order',
              ),
            })}
            disabled={cancel.isPending}
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-bold text-red-700 shadow-sm transition hover:border-red-300 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <XCircle size={16} aria-hidden="true" />
            {cancel.isPending ? 'Cancelling order...' : 'Cancel order'}
          </button>
        )}
      </div>
    </div>
  )
}
