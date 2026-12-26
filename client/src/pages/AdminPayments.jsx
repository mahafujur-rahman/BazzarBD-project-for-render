import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAdminMutation, useAdminPayments } from '../hooks/useAdmin.js'
import { adminApi } from '../services/adminService.js'
import { useDebouncedValue } from '../hooks/useDebouncedValue.js'
import AdminTable from '../components/AdminTable.jsx'
import AdminPagination from '../components/AdminPagination.jsx'
import AdminPageHeader from '../components/AdminPageHeader.jsx'
import { CircleDollarSign, CreditCard, Search, ShieldCheck } from 'lucide-react'

export default function AdminPayments() {
  const [params] = useSearchParams()
  const [view, setView] = useState(
    params.get('view') === 'payment' ? 'payment' : 'refund',
  )
  const [search, setSearch] = useState('')
  const [gateway, setGateway] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const searchTerm = useDebouncedValue(search)
  const { data, isLoading, isError, refetch } = useAdminPayments({
    search: searchTerm || undefined,
    gateway: gateway || undefined,
    status: status || undefined,
    recordType: view,
    page,
    limit: 20,
  })
  const completeRefundMutation = useAdminMutation(
    (orderId) =>
      adminApi.updateOrderStatus(orderId, undefined, undefined, 'complete_refund'),
    ['admin-payments', 'admin-orders', 'admin-order'],
  )
  useEffect(() => {
    setView(params.get('view') === 'payment' ? 'payment' : 'refund')
  }, [params])
  const update = (setter) => (value) => { setter(value); setPage(1) }
  const paymentColumns = [
    { key: 'transactionId', label: 'Transaction' },
    {
      key: 'order',
      label: 'Order',
      render: (payment) => (
        <div>
          <p className="font-black text-slate-950">
            {payment.order?.orderNumber || 'Order unavailable'}
          </p>
          <p className="mt-1 text-xs text-slate-400">Return refund</p>
        </div>
      ),
    },
    { key: 'attemptNumber', label: 'Attempt' },
    { key: 'gateway', label: 'Gateway', render: (payment) => payment.gateway === 'sslcommerz' ? 'SSLCommerz' : 'Cash on delivery' },
    { key: 'amount', label: 'Amount', render: (payment) => `${payment.currency} ${payment.amount}` },
    { key: 'status', label: 'Status', render: (payment) => <span className={`rounded-full border px-2.5 py-1 text-xs font-bold capitalize ${payment.status === 'paid' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : payment.status === 'pending' ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>{payment.status}</span> },
    { key: 'verificationStatus', label: 'Verification', render: (payment) => <span className="capitalize">{payment.verificationStatus}</span> },
    { key: 'timestamps', label: 'Created / paid', render: (payment) => <div className="text-xs"><p>{new Date(payment.createdAt).toLocaleString()}</p><p className="text-slate-500">{payment.paidAt ? `Paid ${new Date(payment.paidAt).toLocaleString()}` : 'Not paid'}</p></div> },
  ]
  const refundColumns = [
    { key: 'order', label: 'Order', render: (payment) => payment.order?.orderNumber || 'Order unavailable' },
    {
      key: 'customer',
      label: 'Customer',
      render: (payment) => {
        const customer = payment.customer || payment.order?.customerSnapshot
        return (
          <div className="text-xs">
            <p className="font-bold text-slate-900">{customer?.name || 'Guest'}</p>
            {customer?.email && <p className="mt-1 break-all text-slate-500">{customer.email}</p>}
          </div>
        )
      },
    },
    {
      key: 'gateway',
      label: 'Payment method',
      render: (payment) => (
        <span className="inline-flex rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800">
          {payment.gateway === 'sslcommerz' ? 'SSLCommerz' : 'Cash on delivery'}
        </span>
      ),
    },
    {
      key: 'transactionId',
      label: 'Transaction reference',
      render: (payment) => (
        <code className="block max-w-52 break-all rounded-lg bg-slate-100 px-2.5 py-2 text-xs font-semibold text-slate-700">
          {payment.transactionId}
        </code>
      ),
    },
    {
      key: 'amount',
      label: 'Refund amount',
      render: (payment) => (
        <p className="text-base font-black text-slate-950">
          {payment.currency} {payment.amount}
        </p>
      ),
    },
    {
      key: 'refundStatus',
      label: 'Status',
      render: (payment) => {
        const refundStatus = payment.refundStatus || payment.status
        return (
          <span className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-bold capitalize ${refundStatus === 'completed' || refundStatus === 'refunded' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : refundStatus === 'failed' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>
            {refundStatus === 'pending' ? 'Pending refund' : refundStatus}
          </span>
        )
      },
    },
    {
      key: 'date',
      label: 'Requested',
      render: (payment) => (
        <div className="text-xs leading-5 text-slate-600">
          <p className="font-bold text-slate-800">
            {new Date(payment.refundRequestedAt || payment.createdAt).toLocaleDateString()}
          </p>
          <p>{new Date(payment.refundRequestedAt || payment.createdAt).toLocaleTimeString()}</p>
        </div>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      render: (payment) =>
        payment.refundStatus === 'completed' || payment.status === 'refunded'
          ? <span className="text-xs font-bold text-emerald-700">Completed</span>
          : (
            <button
              type="button"
              disabled={!payment.order?._id || completeRefundMutation.isPending}
              onClick={() => completeRefundMutation.mutate(payment.order._id)}
              className="rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Complete refund
            </button>
          ),
    },
  ]
  const columns = view === 'refund' ? refundColumns : paymentColumns
  return (
    <div className="space-y-5">
      <AdminPageHeader eyebrow="Financial activity" title="Refund management" description="Approved return refunds are listed here. Use Complete refund to mark a demo refund completed." />
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        <button type="button" onClick={() => { setView('refund'); setStatus(''); setPage(1) }} className={`rounded-lg px-4 py-2 text-sm font-bold ${view === 'refund' ? 'bg-slate-950 text-white' : 'text-slate-600'}`}>Refunds</button>
        <button type="button" onClick={() => { setView('payment'); setStatus(''); setPage(1) }} className={`rounded-lg px-4 py-2 text-sm font-bold ${view === 'payment' ? 'bg-slate-950 text-white' : 'text-slate-600'}`}>Payment attempts</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-sky-700"><CreditCard size={18} /></div><div><p className="text-xs text-slate-400">{view === 'refund' ? 'Refunds on page' : 'Attempts on page'}</p><p className="text-xl font-bold">{data?.items?.length || 0}</p></div></div></div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><CircleDollarSign size={18} /></div><div><p className="text-xs text-slate-400">{view === 'refund' ? 'Completed' : 'Paid'}</p><p className="text-xl font-bold">{(data?.items || []).filter((item) => view === 'refund' ? item.refundStatus === 'completed' || item.status === 'refunded' : item.status === 'paid').length}</p></div></div></div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-700"><ShieldCheck size={18} /></div><div><p className="text-xs text-slate-400">{view === 'refund' ? 'Pending' : 'Pending verification'}</p><p className="text-xl font-bold">{(data?.items || []).filter((item) => view === 'refund' ? item.refundStatus === 'pending' : item.verificationStatus !== 'verified').length}</p></div></div></div>
      </div>
      <div className="grid gap-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm sm:grid-cols-3">
        <label className="text-xs font-bold text-slate-600">Transaction search<span className="relative mt-2 block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} className="h-11 w-full rounded-xl border border-slate-200 pl-10 pr-3 text-sm font-normal outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100" /></span></label>
        <label className="text-xs font-bold text-slate-600">Gateway<select value={gateway} onChange={(event) => update(setGateway)(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"><option value="">All gateways</option><option value="sslcommerz">SSLCommerz</option><option value="cod">COD</option></select></label>
        <label className="text-xs font-bold text-slate-600">Status<select value={status} onChange={(event) => update(setStatus)(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"><option value="">All statuses</option>{(view === 'refund' ? ['pending', 'processing', 'failed', 'refunded'] : ['pending', 'paid', 'failed', 'cancelled', 'refunded']).map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
      </div>
      {isLoading ? <p role="status" className="rounded-xl bg-white p-6">Loading payments…</p> : isError ? <div role="alert" className="rounded-xl bg-white p-6 text-red-700">Unable to load payments. <button onClick={() => refetch()} className="underline">Try again</button></div> : <>
        <AdminTable columns={columns} rows={data?.items || []} emptyMessage={view === 'refund' ? 'No approved refunds match these filters.' : 'No payment attempts match these filters.'} />
        <AdminPagination pagination={data?.pagination} onPageChange={setPage} />
      </>}
    </div>
  )
}
