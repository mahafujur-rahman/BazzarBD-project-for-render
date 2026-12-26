import { useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  Check,
  Circle,
  Clock3,
  CreditCard,
  Package,
  UserRound,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAdminMutation, useAdminOrder } from '../hooks/useAdmin.js'
import { adminApi } from '../services/adminService.js'
import {
  getOrderStatusLabel,
  ORDER_TRACKING_STAGES,
} from '../utils/orderStatus.js'

const transitions = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery'],
  out_for_delivery: ['delivered'],
  delivered: ['completed', 'returned'],
  completed: ['returned'],
  cancelled: [],
  returned: [],
}

const stageTitles = {
  confirmed: 'Order Verification & Acceptance',
  processing: 'Ready to Ship',
  shipped: 'Handover for Delivery',
  out_for_delivery: 'Ready for Delivery',
  delivered: 'Handover & Delivery Completed',
  completed: 'Order Completed',
}

function paymentLabel(order) {
  if (order.paymentMethod === 'cod' && order.paymentStatus === 'pending') {
    return 'Unpaid'
  }
  return order.paymentStatus || 'Pending'
}

function transitionLabel(status, order) {
  if (status === 'delivered' && order.paymentMethod === 'cod') {
    return 'Handover & Payment Completed'
  }
  return getOrderStatusLabel(status, order.paymentMethod, order.paymentStatus)
}

function paymentBadgeClass(status) {
  if (status === 'paid') return 'border-emerald-200 bg-emerald-50 text-emerald-800'
  if (status === 'pending') return 'border-amber-200 bg-amber-50 text-amber-800'
  if (status === 'failed') return 'border-rose-200 bg-rose-50 text-rose-800'
  if (status === 'refunded') return 'border-violet-200 bg-violet-50 text-violet-800'
  return 'border-slate-200 bg-slate-50 text-slate-700'
}

function formatDate(value) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString()
}

function actorName(entry) {
  if (entry.actor === 'system') return 'System'
  if (entry.actor === 'customer' || entry.actor === 'guest') return entry.actor
  const name = entry.actorId?.name || entry.actorName
  return name ? `Admin · ${name}` : 'Admin'
}

function LoadingDetails() {
  return (
    <div role="status" aria-label="Loading order details" className="space-y-5 p-5">
      <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
      <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />
      <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
      <span className="sr-only">Loading order details…</span>
    </div>
  )
}

function OrderTimeline({ order, history }) {
  const terminal = ['cancelled', 'returned'].includes(order.orderStatus)
  const isFinished = order.orderStatus === 'completed'
  const activeStageIndex = order.orderStatus === 'pending'
    ? 1
    : ORDER_TRACKING_STAGES.indexOf(order.orderStatus)
  const lastRecordedStageIndex = terminal
    ? history.reduce((lastIndex, entry) => {
      const index = ORDER_TRACKING_STAGES.indexOf(entry.status)
      return index >= 0 ? Math.max(lastIndex, index) : lastIndex
    }, -1)
    : activeStageIndex

  return (
    <ol className="mt-5 space-y-0">
      {ORDER_TRACKING_STAGES.slice(1).map((status, index) => {
        const stageIndex = index + 1
        const isCurrent = !terminal && !isFinished && stageIndex === lastRecordedStageIndex
        const isComplete = isFinished || (terminal
          ? stageIndex <= lastRecordedStageIndex
          : stageIndex < lastRecordedStageIndex)
        const event = history.find((entry) => entry.status === status)
        const title = status === 'delivered' && order.paymentMethod === 'cod'
          ? 'Handover & Payment Completed'
          : stageTitles[status]

        return (
          <li key={status} className="relative flex gap-4 pb-6 last:pb-0">
            {stageIndex < ORDER_TRACKING_STAGES.length - 1 && (
              <span
                aria-hidden="true"
                className={`absolute left-[15px] top-8 h-[calc(100%-1rem)] w-px ${
                  isComplete ? 'bg-emerald-300' : 'bg-slate-200'
                }`}
              />
            )}
            <span
              aria-label={isComplete ? 'Completed' : isCurrent ? 'Current' : 'Upcoming'}
              className={`relative z-10 grid size-8 shrink-0 place-items-center rounded-full border-2 ${
                isComplete
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : isCurrent
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700 ring-4 ring-emerald-100'
                    : 'border-slate-200 bg-white text-slate-400'
              }`}
            >
              {isComplete ? <Check size={16} aria-hidden="true" /> : isCurrent ? <Clock3 size={15} aria-hidden="true" /> : <Circle size={12} aria-hidden="true" />}
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className={`text-sm font-bold ${isCurrent ? 'text-emerald-900' : isComplete ? 'text-slate-800' : 'text-slate-400'}`}>
                  {title}
                </p>
                {isCurrent && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-emerald-800">Current</span>}
                {isComplete && <span className="text-xs font-semibold text-emerald-700">Complete</span>}
              </div>
              {event && (
                <div className="mt-1 text-xs text-slate-500">
                  {formatDate(event.at)}
                  {event.note && <p className="mt-1 text-sm text-slate-600">{event.note}</p>}
                </div>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export default function AdminOrderManagementDrawer({ orderId, onClose }) {
  const [selectedStatus, setSelectedStatus] = useState('')
  const [statusNote, setStatusNote] = useState('')
  const [confirming, setConfirming] = useState(false)
  const { data: order, isLoading, isError, refetch } = useAdminOrder(orderId)
  const statusMutation = useAdminMutation(
    ({ status, note, action }) =>
      adminApi.updateOrderStatus(orderId, status, note, action),
    ['admin-orders', 'admin-order'],
  )
  const codMutation = useAdminMutation(
    (note) => adminApi.collectCOD(orderId, note),
    ['admin-orders', 'admin-order', 'admin-payments'],
  )
  const history = useMemo(
    () => [...(order?.statusHistory || [])].sort(
      (left, right) => new Date(left.at).getTime() - new Date(right.at).getTime(),
    ),
    [order?.statusHistory],
  )

  useEffect(() => {
    if (!orderId) return undefined
    function handleEscape(event) {
      if (event.key === 'Escape') {
        if (confirming) setConfirming(false)
        else onClose()
      }
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [confirming, onClose, orderId])

  if (!orderId) return null

  const nextStatuses = (transitions[order?.orderStatus] || [])
    .filter((status) => status !== 'cancelled' || order.paymentStatus !== 'paid')
    .filter((status) => status !== 'completed' || order.paymentStatus === 'paid')
    .filter((status) => status !== 'delivered' || (
      order.paymentMethod === 'cod'
        ? order.paymentStatus === 'pending'
        : order.paymentStatus === 'paid'
    ))
  const isPending = statusMutation.isPending || codMutation.isPending
  const selectedLabel = selectedStatus
    ? transitionLabel(selectedStatus, order)
    : ''

  function applyStatus() {
    if (!selectedStatus || !order) return
    const note = statusNote.trim()
    const onSuccess = () => {
      toast.success(`Order status updated to ${transitionLabel(selectedStatus, order)}`)
      setSelectedStatus('')
      setStatusNote('')
      setConfirming(false)
    }

    if (order.paymentMethod === 'cod' && selectedStatus === 'delivered') {
      codMutation.mutate(note, { onSuccess })
      return
    }
    statusMutation.mutate(
      { status: selectedStatus, note },
      { onSuccess },
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !confirming) onClose()
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Manage order"
        className="flex h-full w-full max-w-2xl flex-col bg-slate-50 shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-700">Order management</p>
            <h2 className="mt-1 truncate text-xl font-black text-slate-950">
              {order?.orderNumber || 'Order details'}
            </h2>
            {order && (
              <p className="mt-1 text-xs text-slate-500">ID: {order._id}</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close order management"
            onClick={onClose}
            className="rounded-xl border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X size={18} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {isLoading ? <LoadingDetails /> : isError || !order ? (
            <div role="alert" className="rounded-2xl border border-rose-200 bg-white p-6 text-center">
              <p className="font-semibold text-rose-800">Unable to load this order.</p>
              <button type="button" onClick={() => refetch()} className="mt-3 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-bold text-white">
                Try again
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Current order status</p>
                    <span className="mt-2 inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-800">
                      {getOrderStatusLabel(order.orderStatus, order.paymentMethod, order.paymentStatus)}
                    </span>
                  </div>
                  <div className="text-right text-xs text-slate-500">
                    <CalendarDays size={15} className="ml-auto mb-1" aria-hidden="true" />
                    {formatDate(order.createdAt)}
                  </div>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500"><UserRound size={14} /> Customer</p>
                    <p className="mt-2 font-semibold text-slate-900">{order.customerSnapshot?.name || order.shippingAddress?.recipientName || 'Guest'}</p>
                    {order.customerSnapshot?.email && <p className="mt-0.5 break-all text-sm text-slate-600">{order.customerSnapshot.email}</p>}
                    <p className="mt-0.5 text-sm text-slate-600">{order.shippingAddress?.phone || order.customerSnapshot?.phone || 'No phone provided'}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500"><CreditCard size={14} /> Payment</p>
                    <p className="mt-2 font-semibold text-slate-900">{order.paymentMethod === 'sslcommerz' ? 'SSLCommerz' : 'Cash on Delivery'}</p>
                    <span className={`mt-1 inline-flex rounded-full border px-2.5 py-1 text-xs font-bold capitalize ${paymentBadgeClass(order.paymentStatus)}`}>
                      {paymentLabel(order)}
                    </span>
                    <p className="mt-2 text-sm font-bold text-slate-900">৳{order.pricing?.grandTotal ?? 0}</p>
                  </div>
                </div>
                <div className="mt-4">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500"><Package size={14} /> Products</p>
                  <ul className="mt-2 divide-y divide-slate-100">
                    {order.items?.map((item, index) => (
                      <li key={`${item.variantId || item.productName}-${index}`} className="flex items-center gap-3 py-3">
                        {item.image?.url ? (
                          <img src={item.image.url} alt="" className="size-12 shrink-0 rounded-lg border border-slate-100 object-cover" />
                        ) : (
                          <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400"><Package size={18} /></span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900">{item.productName}</p>
                          <p className="text-xs text-slate-500">Qty {item.quantity} · ৳{item.unitPrice} each</p>
                        </div>
                        <p className="shrink-0 text-sm font-bold text-slate-800">৳{item.lineTotal}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Fulfillment</p>
                    <h3 className="mt-1 text-lg font-black text-slate-950">Order progress</h3>
                  </div>
                  {['cancelled', 'returned'].includes(order.orderStatus) && (
                    <span className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-800">
                      {getOrderStatusLabel(order.orderStatus)}
                    </span>
                  )}
                </div>
                <OrderTimeline order={order} history={history} />
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Updates & admin notes</p>
                <h3 className="mt-1 text-lg font-black text-slate-950">Status history</h3>
                {history.length ? (
                  <ol className="mt-4 space-y-4">
                    {history.map((entry, index) => (
                      <li key={`${entry._id || entry.at}-${index}`} className="relative border-l-2 border-emerald-200 pb-1 pl-4 last:border-transparent">
                        <span className="absolute -left-[7px] top-1 size-3 rounded-full border-2 border-emerald-600 bg-white" />
                        <p className="text-sm font-bold text-slate-900">{getOrderStatusLabel(entry.status, order.paymentMethod, order.paymentStatus)}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{formatDate(entry.at)} · {actorName(entry)}</p>
                        {entry.note && <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{entry.note}</p>}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-4 rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">No status updates have been recorded yet.</p>
                )}
              </section>

              <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Admin action</p>
                <h3 className="mt-1 text-lg font-black text-slate-950">Update order status</h3>
                <p className="mt-1 text-sm text-slate-500">Payment status is verified separately and cannot be changed here.</p>
                {order.paymentMethod === 'sslcommerz' &&
                  order.paymentStatus === 'paid' &&
                  transitions[order.orderStatus]?.includes('cancelled') && (
                    <p role="status" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                      This prepaid order can only be cancelled after its refund is confirmed by SSLCommerz.
                    </p>
                  )}
                {nextStatuses.length > 0 ? (
                  <div className="mt-4 space-y-4">
                    <label className="block text-sm font-semibold text-slate-700">
                      New status
                      <select
                        aria-label="New order status"
                        value={selectedStatus}
                        onChange={(event) => setSelectedStatus(event.target.value)}
                        disabled={isPending}
                        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                      >
                        <option value="">Choose an available status</option>
                        {nextStatuses.map((status) => (
                          <option key={status} value={status}>
                            {transitionLabel(status, order)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {selectedStatus && (
                      <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3">
                        <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">Status preview</p>
                        <p className="mt-1 font-bold text-emerald-950">{selectedLabel}</p>
                      </div>
                    )}
                    <label className="block text-sm font-semibold text-slate-700">
                      Admin note <span className="font-normal text-slate-400">(optional)</span>
                      <textarea
                        aria-label="Admin note"
                        value={statusNote}
                        onChange={(event) => setStatusNote(event.target.value)}
                        maxLength={500}
                        rows={3}
                        disabled={isPending}
                        placeholder="Add a short update for the customer"
                        className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                      />
                    </label>
                    {order.paymentMethod === 'cod' && selectedStatus === 'delivered' && (
                      <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                        Confirm only after the customer has received the order and cash payment has been collected.
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={!selectedStatus || isPending}
                      onClick={() => setConfirming(true)}
                      className="w-full rounded-xl bg-emerald-800 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Save status
                    </button>
                  </div>
                ) : (
                  <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">No further status transitions are available.</p>
                )}
                {order.returnRequest?.status === 'requested' && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => statusMutation.mutate(
                      { action: 'reject_return', note: statusNote },
                      {
                        onSuccess: () => {
                          toast.success('Return request rejected')
                          setStatusNote('')
                        },
                      },
                    )}
                    className="mt-4 w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Reject return request
                  </button>
                )}
              </section>
            </div>
          )}
        </div>

        {confirming && order && (
          <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/50 p-4">
            <section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-drawer-status"
              className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            >
              <h3 id="confirm-drawer-status" className="text-xl font-black text-slate-950">Confirm status update</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                {order.paymentMethod === 'cod' && selectedStatus === 'delivered'
                  ? 'Confirm that the customer received the order and COD payment was collected.'
                  : `Update ${order.orderNumber} to ${selectedLabel}?`}
              </p>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" disabled={isPending} onClick={() => setConfirming(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50">
                  Cancel
                </button>
                <button type="button" disabled={isPending} onClick={applyStatus} className="rounded-xl bg-emerald-800 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
                  {isPending ? 'Saving…' : 'Confirm & save'}
                </button>
              </div>
            </section>
          </div>
        )}
      </aside>
    </div>
  )
}
