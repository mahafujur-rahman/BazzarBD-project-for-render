import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardList, Search } from 'lucide-react'
import { useAdminOrders } from '../hooks/useAdmin.js'
import { useDebouncedValue } from '../hooks/useDebouncedValue.js'
import AdminTable from '../components/AdminTable.jsx'
import AdminPagination from '../components/AdminPagination.jsx'
import AdminPageHeader from '../components/AdminPageHeader.jsx'
import { ORDER_STATUS_LABELS, getOrderStatusLabel } from '../utils/orderStatus.js'
import AdminOrderManagementDrawer from './AdminOrderManagementDrawer.jsx'

function orderStatusClass(status) {
  if (status === 'completed' || status === 'delivered') return 'border-emerald-200 bg-emerald-50 text-emerald-800'
  if (status === 'cancelled' || status === 'returned') return 'border-rose-200 bg-rose-50 text-rose-800'
  if (status === 'shipped' || status === 'out_for_delivery') return 'border-sky-200 bg-sky-50 text-sky-800'
  if (status === 'confirmed' || status === 'processing') return 'border-amber-200 bg-amber-50 text-amber-800'
  return 'border-slate-200 bg-slate-50 text-slate-700'
}

function paymentClass(status) {
  if (status === 'paid') return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  if (status === 'pending') return 'border-amber-200 bg-amber-50 text-amber-700'
  if (status === 'failed') return 'border-rose-200 bg-rose-50 text-rose-700'
  if (status === 'refunded') return 'border-violet-200 bg-violet-50 text-violet-700'
  return 'border-slate-200 bg-slate-50 text-slate-700'
}

export default function AdminOrders() {
  const [selectedOrderId, setSelectedOrderId] = useState(null)
  const [search, setSearch] = useState('')
  const [paymentStatus, setPaymentStatus] = useState('')
  const [orderStatus, setOrderStatus] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const searchTerm = useDebouncedValue(search)
  const filters = {
    search: searchTerm || undefined,
    paymentStatus: paymentStatus || undefined,
    orderStatus: orderStatus || undefined,
    from: from || undefined,
    to: to || undefined,
    page,
    limit: 20,
  }
  const { data, isLoading, isError, refetch } = useAdminOrders(filters)
  const update = (setter) => (value) => { setter(value); setPage(1) }
  const columns = [
    { key: 'orderNumber', label: 'Order ID', render: (order) => <div><Link to={`/admin/orders/${order._id}`} className="font-bold text-emerald-800 hover:underline">{order.orderNumber}</Link><p className="mt-0.5 text-[11px] text-slate-400">{order._id}</p></div> },
    { key: 'customer', label: 'Customer', render: (order) => <div><p>{order.customerSnapshot?.name || order.shippingAddress?.recipientName || 'Guest'}</p><p className="text-xs text-slate-500">{order.shippingAddress?.phone}</p></div> },
    { key: 'product', label: 'Product', render: (order) => {
      const itemCount = order.items?.reduce((sum, item) => sum + (item.quantity || 0), 0) || 0
      return <div className="flex min-w-44 items-center gap-2.5">{order.items?.[0]?.image?.url ? <img src={order.items[0].image.url} alt="" className="size-10 shrink-0 rounded-lg border border-slate-100 object-cover" /> : <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500">{order.items?.length || 0}</span>}<div><p className="max-w-40 truncate font-medium text-slate-800">{order.items?.[0]?.productName || 'Order items'}</p><p className="text-xs text-slate-500">{order.items?.length || 0} product{order.items?.length === 1 ? '' : 's'} · {itemCount} item{itemCount === 1 ? '' : 's'}</p></div></div>
    } },
    { key: 'createdAt', label: 'Order date', render: (order) => new Date(order.createdAt).toLocaleDateString() },
    { key: 'total', label: 'Total', render: (order) => <span className="font-bold text-slate-900">৳{order.pricing?.grandTotal ?? 0}</span> },
    { key: 'paymentMethod', label: 'Payment', render: (order) => <div><p className="text-xs font-semibold text-slate-700">{order.paymentMethod === 'sslcommerz' ? 'SSLCommerz' : 'COD'}</p><span className={`mt-1 inline-flex rounded-full border px-2.5 py-1 text-xs font-bold capitalize ${paymentClass(order.paymentStatus)}`}>{order.paymentMethod === 'cod' && order.paymentStatus === 'pending' ? 'Unpaid' : order.paymentStatus || 'pending'}</span></div> },
    { key: 'orderStatus', label: 'Order status', render: (order) => <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${orderStatusClass(order.orderStatus)}`}>{getOrderStatusLabel(order.orderStatus, order.paymentMethod, order.paymentStatus)}</span> },
    { key: 'actions', label: 'Actions', render: (order) => <button type="button" onClick={() => setSelectedOrderId(order._id)} className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-emerald-800 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-900 focus:outline-none focus:ring-4 focus:ring-emerald-100"><ClipboardList size={15} aria-hidden="true" />Manage Order</button> },
  ]

  return (
    <div className="space-y-5">
      <AdminPageHeader eyebrow="Sales operations" title="Orders" description="Search by order number or delivery phone and filter by state and date." />
      <div className="grid gap-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs font-bold text-slate-600 lg:col-span-2"><span>Order number or phone</span><span className="relative mt-2 block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} className="h-11 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm font-normal outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100" /></span></label>
        <label className="text-sm">Order status<select value={orderStatus} onChange={(event) => update(setOrderStatus)(event.target.value)} className="mt-1 w-full rounded border px-3 py-2"><option value="">All statuses</option>{['pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'completed', 'cancelled', 'returned'].map((item) => <option key={item} value={item}>{getOrderStatusLabel(item, 'sslcommerz', 'paid') || ORDER_STATUS_LABELS[item] || item}</option>)}</select></label>
        <label className="text-sm">Payment status<select value={paymentStatus} onChange={(event) => update(setPaymentStatus)(event.target.value)} className="mt-1 w-full rounded border px-3 py-2"><option value="">All payments</option>{['pending', 'paid', 'failed', 'refunded'].map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
        <label className="text-sm">From<input type="date" value={from} onChange={(event) => update(setFrom)(event.target.value)} className="mt-1 w-full rounded border px-3 py-2" /></label>
        <label className="text-sm">To<input type="date" value={to} min={from || undefined} onChange={(event) => update(setTo)(event.target.value)} className="mt-1 w-full rounded border px-3 py-2" /></label>
      </div>
      {isLoading ? <div role="status" aria-label="Loading orders" className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5">{Array.from({ length: 5 }, (_, index) => <div key={index} className="h-14 animate-pulse rounded-xl bg-slate-100" />)}<span className="sr-only">Loading orders…</span></div> : isError ? <div role="alert" className="rounded-xl bg-white p-6 text-red-700">Unable to load orders. <button onClick={() => refetch()} className="underline">Try again</button></div> : <>
        <AdminTable columns={columns} rows={data?.items || []} emptyMessage="No orders match these filters." />
        <AdminPagination pagination={data?.pagination} onPageChange={setPage} />
      </>}
      <AdminOrderManagementDrawer
        key={selectedOrderId || 'closed'}
        orderId={selectedOrderId}
        onClose={() => setSelectedOrderId(null)}
      />
    </div>
  )
}
