import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useAdminMutation, useAdminOrder } from '../hooks/useAdmin.js'
import { adminApi } from '../services/adminService.js'
import { getOrderStatusLabel } from '../utils/orderStatus.js'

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
const trackingSchema = z.object({
  carrier: z.string().trim().min(1, 'Carrier is required'),
  trackingNumber: z.string().trim().min(1, 'Tracking number is required'),
})

export default function AdminOrderDetails() {
  const { id } = useParams()
  const [statusNote, setStatusNote] = useState('')
  const [selectedStatus, setSelectedStatus] = useState('')
  const [confirmingStatus, setConfirmingStatus] = useState('')
  const { data: order, isLoading, isError, refetch } = useAdminOrder(id)
  const statusMutation = useAdminMutation(
    ({ status, note, action }) =>
      adminApi.updateOrderStatus(id, status, note, action),
    ['admin-orders', 'admin-order'],
  )
  const trackingMutation = useAdminMutation(
    (payload) => adminApi.updateTracking(id, payload),
    ['admin-order'],
  )
  const codMutation = useAdminMutation(
    (note) => adminApi.collectCOD(id, note),
    ['admin-order', 'admin-orders', 'admin-payments'],
  )
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(trackingSchema),
    defaultValues: { carrier: '', trackingNumber: '' },
  })
  useEffect(() => {
    if (order?.tracking) reset({ carrier: order.tracking.carrier || '', trackingNumber: order.tracking.trackingNumber || '' })
  }, [order, reset])

  if (isLoading) return <p role="status" className="p-4">Loading order…</p>
  if (isError || !order) return <div role="alert" className="p-4 text-red-700">Order not found. <button onClick={() => refetch()} className="underline">Try again</button></div>

  const validTransitions = (transitions[order.orderStatus] || [])
    .filter((next) => next !== 'cancelled' || order.paymentStatus !== 'paid')
    .filter((next) => next !== 'delivered' || (
      order.paymentMethod === 'sslcommerz' && order.paymentStatus === 'paid'
    ))
    .filter((next) => next !== 'completed' || order.paymentStatus === 'paid')
  const address = order.shippingAddress || {}

  function confirmStatusChange() {
    if (!confirmingStatus) return
    const note = statusNote.trim()
    const onSuccess = () => {
      toast.success(`Order ${getOrderStatusLabel(confirmingStatus, order.paymentMethod, order.paymentStatus).toLowerCase()}`)
      setStatusNote('')
      setSelectedStatus('')
      setConfirmingStatus('')
    }

    if (order.paymentMethod === 'cod' && confirmingStatus === 'delivered') {
      codMutation.mutate(note, { onSuccess })
      return
    }
    statusMutation.mutate(
      { status: confirmingStatus, note },
      { onSuccess },
    )
  }

  const isConfirming = statusMutation.isPending || codMutation.isPending
  const confirmationIsCod = order.paymentMethod === 'cod' &&
    confirmingStatus === 'delivered'

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><Link to="/admin/orders" className="text-sm text-emerald-800">← Orders</Link><h1 className="mt-2 text-2xl font-bold">{order.orderNumber}</h1><p className="mt-1 text-slate-600">{getOrderStatusLabel(order.orderStatus, order.paymentMethod, order.paymentStatus)} · {order.paymentMethod} payment {order.paymentStatus}</p></div>
        <div className="text-sm text-slate-600">Placed {new Date(order.createdAt).toLocaleString()}</div>
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        <section className="space-y-4 rounded-xl border bg-white p-5 xl:col-span-2">
          <h2 className="text-lg font-semibold">Order items</h2>
          <div className="overflow-x-auto"><table className="w-full min-w-[500px] text-left text-sm"><thead className="border-b text-slate-500"><tr><th className="py-2">Product snapshot</th><th>SKU / Variant</th><th>Qty</th><th>Unit</th><th>Total</th></tr></thead><tbody>{order.items?.map((item, index) => <tr key={`${item.variantId}-${index}`} className="border-b"><td className="py-3"><div className="flex items-center gap-3">{item.image?.url && <img src={item.image.url} alt="" className="h-12 w-12 rounded object-cover" />}<div><p className="font-medium">{item.productName}</p><p className="text-xs text-slate-500">{item.attributes?.map((attribute) => `${attribute.name}: ${attribute.value}`).join(' · ')}</p></div></div></td><td>{item.sku}</td><td>{item.quantity}</td><td>৳{item.unitPrice}</td><td>৳{item.lineTotal}</td></tr>)}</tbody></table></div>
          <dl className="ml-auto grid max-w-sm grid-cols-2 gap-2 text-sm"><dt>Subtotal</dt><dd className="text-right">৳{order.pricing?.subtotal}</dd><dt>Delivery</dt><dd className="text-right">৳{order.pricing?.deliveryFee}</dd><dt>Discount</dt><dd className="text-right">−৳{order.pricing?.discount}</dd><dt>Tax</dt><dd className="text-right">৳{order.pricing?.tax}</dd><dt className="border-t pt-2 font-semibold">Grand total</dt><dd className="border-t pt-2 text-right font-semibold">৳{order.pricing?.grandTotal} {order.pricing?.currency}</dd></dl>
        </section>
        <section className="rounded-xl border bg-white p-5">
          <h2 className="text-lg font-semibold">Customer and delivery</h2>
          <p className="mt-3 font-medium">{order.customerSnapshot?.name || address.recipientName || 'Guest'}</p>
          {order.customerSnapshot?.email && <p className="text-sm">{order.customerSnapshot.email}</p>}
          <p className="text-sm">{address.phone}</p>
          <address className="mt-3 not-italic text-sm text-slate-700">{[address.area, address.upazila, address.district, address.division, address.fullAddress].filter(Boolean).join(', ')}{address.postalCode ? ` ${address.postalCode}` : ''}</address>
          {address.deliveryInstructions && <p className="mt-2 text-sm text-slate-500">Instructions: {address.deliveryInstructions}</p>}
          {order.deliverySnapshot && <p className="mt-3 text-sm">Delivery fee: ৳{order.deliverySnapshot.charge ?? order.pricing?.deliveryFee}{Number.isFinite(Number(order.deliverySnapshot.estimatedDaysMin)) && Number.isFinite(Number(order.deliverySnapshot.estimatedDaysMax)) ? ` · Estimated ${order.deliverySnapshot.estimatedDaysMin}–${order.deliverySnapshot.estimatedDaysMax} days` : ''}</p>}
        </section>
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <section className="space-y-4 rounded-xl border bg-white p-5">
          <h2 className="text-lg font-semibold">Order status</h2>
          <p className="text-sm text-slate-600">Payment status is separate and cannot be changed here.</p>
          <label className="block text-sm">Transition note<textarea value={statusNote} onChange={(event) => setStatusNote(event.target.value)} maxLength={500} rows={2} className="mt-1 w-full rounded border px-3 py-2" /></label>
          {validTransitions.length > 0 && (
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="flex-1 text-sm">
                Next status
                <select
                  aria-label="Next order status"
                  value={selectedStatus}
                  onChange={(event) => setSelectedStatus(event.target.value)}
                  className="mt-1 w-full rounded-lg border px-3 py-2.5"
                >
                  <option value="">Choose a status</option>
                  {validTransitions.map((nextStatus) => (
                    <option key={nextStatus} value={nextStatus}>
                      {getOrderStatusLabel(nextStatus, order.paymentMethod, order.paymentStatus)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                disabled={!selectedStatus || isConfirming}
                onClick={() => setConfirmingStatus(selectedStatus)}
                className="self-end rounded-lg bg-emerald-800 px-4 py-2.5 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Review status update
              </button>
            </div>
          )}
          {order.returnRequest?.status === 'requested' && (
            <button
              type="button"
              disabled={statusMutation.isPending}
              onClick={() => statusMutation.mutate(
                { action: 'reject_return', note: statusNote },
                {
                  onSuccess: () => {
                    toast.success('Return request rejected')
                    setStatusNote('')
                  },
                },
              )}
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 disabled:opacity-50"
            >
              Reject return request
            </button>
          )}
          {validTransitions.length === 0 && order.orderStatus !== 'cancelled' && order.orderStatus !== 'returned' && (
            <p className="text-sm text-slate-500">No further status transitions are available.</p>
          )}
          {order.paymentMethod === 'cod' &&
            order.paymentStatus === 'pending' &&
            order.orderStatus === 'out_for_delivery' && (
              <button
                type="button"
                disabled={isConfirming}
                onClick={() => setConfirmingStatus('delivered')}
                className="rounded-lg bg-emerald-800 px-4 py-2.5 font-semibold text-white disabled:opacity-50"
              >
                Confirm delivery &amp; collect COD
              </button>
            )}
        </section>
        <section className="space-y-4 rounded-xl border bg-white p-5">
          <h2 className="text-lg font-semibold">Courier tracking</h2>
          {order.tracking?.trackingNumber && <p className="text-sm text-slate-600">Current: {order.tracking.carrier} · {order.tracking.trackingNumber}</p>}
          <form onSubmit={handleSubmit((values) => trackingMutation.mutate(values, { onSuccess: () => toast.success('Tracking updated') }))} className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Carrier<input {...register('carrier')} className="mt-1 w-full rounded border px-3 py-2" />{errors.carrier && <span className="text-red-700">{errors.carrier.message}</span>}</label>
            <label className="text-sm">Tracking number<input {...register('trackingNumber')} className="mt-1 w-full rounded border px-3 py-2" />{errors.trackingNumber && <span className="text-red-700">{errors.trackingNumber.message}</span>}</label>
            <button disabled={trackingMutation.isPending} className="rounded-lg border px-4 py-2.5 sm:col-span-2">Save tracking</button>
          </form>
        </section>
      </div>
      <section className="rounded-xl border bg-white p-5">
        <h2 className="text-lg font-semibold">Status history</h2>
        {order.statusHistory?.length ? (
          <ol className="mt-4 space-y-4">
            {order.statusHistory.map((entry, index) => (
              <li key={`${entry.at}-${index}`} className="border-l-2 border-emerald-700 pl-4">
                <p className="font-semibold">{getOrderStatusLabel(entry.status, order.paymentMethod, order.paymentStatus)}</p>
                <p className="text-sm text-slate-600">
                  {entry.actor === 'customer' || entry.actor === 'guest'
                    ? entry.actor
                    : entry.actor === 'system'
                      ? 'System'
                      : `Admin ${entry.actorId || entry.actor}`}
                  {' · '}
                  {new Date(entry.at).toLocaleString()}
                </p>
                {entry.note && <p className="mt-1 text-sm">{entry.note}</p>}
                {entry.notificationStatus && entry.notificationStatus !== 'not_required' && (
                  <p className="mt-1 text-xs text-slate-500">
                    Customer email: {entry.notificationStatus}
                    {entry.notificationError ? ` — ${entry.notificationError}` : ''}
                  </p>
                )}
              </li>
            ))}
          </ol>
        ) : <p className="mt-3 text-sm text-slate-500">No status history is recorded.</p>}
      </section>
      {confirmingStatus && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-order-status-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2 id="confirm-order-status-title" className="text-xl font-bold">
              {confirmationIsCod ? 'Confirm delivery and COD payment' : 'Confirm order status update'}
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              {confirmationIsCod
                ? 'Confirm that the customer received the order and cash payment was collected.'
                : `Change status to ${getOrderStatusLabel(confirmingStatus, order.paymentMethod, order.paymentStatus)}?`}
            </p>
            {statusNote.trim() && (
              <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
                <p className="font-semibold text-slate-600">Note</p>
                <p className="mt-1 whitespace-pre-wrap">{statusNote.trim()}</p>
              </div>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={isConfirming}
                onClick={() => setConfirmingStatus('')}
                className="rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isConfirming}
                onClick={confirmStatusChange}
                className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {isConfirming ? 'Updating…' : 'Confirm update'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
