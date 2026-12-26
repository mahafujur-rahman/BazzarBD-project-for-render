import { useState } from 'react'
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  CircleDollarSign,
  CreditCard,
  LoaderCircle,
  PackageX,
  ReceiptText,
  RefreshCcw,
  ShoppingBag,
  TrendingUp,
  WalletCards,
} from 'lucide-react'
import { useAdminDashboard } from '../hooks/useAdmin.js'

function formatMoney(value) {
  return `৳${value || 0}`
}

function formatCompactMoney(value) {
  return `৳${new Intl.NumberFormat('en-BD', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value || 0)}`
}

function ProductRevenueTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const product = payload[0].payload
  return (
    <div className="min-w-44 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-[0_16px_40px_rgba(15,23,42,0.16)] backdrop-blur">
      <p className="font-bold text-slate-950">{product.name}</p>
      <div className="mt-2 grid grid-cols-2 gap-3 text-xs">
        <div>
          <p className="text-slate-400">Revenue</p>
          <p className="mt-0.5 font-bold text-emerald-700">{formatMoney(product.revenue)}</p>
        </div>
        <div>
          <p className="text-slate-400">Units sold</p>
          <p className="mt-0.5 font-bold text-slate-800">{product.quantity || 0}</p>
        </div>
      </div>
    </div>
  )
}

function statusStyles(status) {
  const normalized = String(status || '').toLowerCase()
  if (normalized === 'paid') return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  if (normalized === 'pending') return 'border-amber-200 bg-amber-50 text-amber-700'
  if (normalized === 'failed' || normalized === 'cancelled') return 'border-red-200 bg-red-50 text-red-700'
  return 'border-slate-200 bg-slate-50 text-slate-700'
}

export default function AdminDashboard() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const { data, isLoading, isError } = useAdminDashboard({
    from: from || undefined,
    to: to || undefined,
  })

  if (isLoading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-semibold text-slate-600 shadow-sm">
          <LoaderCircle className="h-5 w-5 animate-spin text-emerald-700" />
          Loading dashboard
        </div>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <div className="max-w-sm rounded-3xl border border-red-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-red-50 text-red-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-slate-950">Dashboard unavailable</h1>
          <p className="mt-2 text-sm leading-6 text-red-600">
            Unable to load dashboard data. Please try again.
          </p>
        </div>
      </div>
    )
  }

  const cards = [
    ['Gross order value', formatMoney(data.grossOrderValue), ReceiptText, 'bg-slate-100 text-slate-700'],
    ['Collected revenue', formatMoney(data.collectedRevenue), CircleDollarSign, 'bg-emerald-100 text-emerald-700'],
    ['Pending COD', formatMoney(data.pendingCOD), CreditCard, 'bg-amber-100 text-amber-700'],
    ['Returned items', data.returnedItems || 0, RefreshCcw, 'bg-rose-100 text-rose-700'],
    ['Net collected revenue', formatMoney(data.netCollectedRevenue), WalletCards, 'bg-sky-100 text-sky-700'],
    ['Orders', data.orders || 0, ShoppingBag, 'bg-violet-100 text-violet-700'],
  ]
  const topProducts = [...(data.topProducts || [])].sort(
    (first, second) => (second.revenue || 0) - (first.revenue || 0),
  )
  const chartRevenue = topProducts.reduce(
    (total, product) => total + (product.revenue || 0),
    0,
  )
  const chartUnits = topProducts.reduce(
    (total, product) => total + (product.quantity || 0),
    0,
  )
  const chartColors = ['#047857', '#059669', '#10b981', '#34d399', '#6ee7b7']

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-slate-950 px-5 py-6 text-white shadow-[0_20px_50px_rgba(15,23,42,0.16)] sm:px-7 sm:py-7">
        <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-emerald-300">
              <TrendingUp className="h-4 w-4" />
              Business overview
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Dashboard</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
              Collected revenue is not profit; product costs are not recorded.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="text-xs font-semibold text-slate-300">
              <span className="mb-2 block">From</span>
              <span className="flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 focus-within:border-emerald-400">
                <CalendarDays className="h-4 w-4 text-slate-400" />
                <input
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  aria-label="Dashboard date from"
                  max={to || undefined}
                  className="w-36 bg-transparent text-sm text-white outline-none [color-scheme:dark]"
                />
              </span>
            </label>
            <label className="text-xs font-semibold text-slate-300">
              <span className="mb-2 block">To</span>
              <span className="flex h-11 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 focus-within:border-emerald-400">
                <CalendarDays className="h-4 w-4 text-slate-400" />
                <input
                  type="date"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  aria-label="Dashboard date to"
                  min={from || undefined}
                  className="w-36 bg-transparent text-sm text-white outline-none [color-scheme:dark]"
                />
              </span>
            </label>
            {(from || to) && (
              <button
                type="button"
                onClick={() => {
                  setFrom('')
                  setTo('')
                }}
                className="h-11 rounded-xl border border-white/10 px-4 text-sm font-bold text-slate-200 transition hover:border-white/20 hover:bg-white/10"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6" aria-label="Dashboard metrics">
        {cards.map(([label, value, Icon, tone]) => (
          <article
            key={label}
            className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.05)] transition hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_16px_38px_rgba(15,23,42,0.09)]"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium leading-5 text-slate-500">{label}</p>
              <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${tone}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-4 text-2xl font-bold tracking-tight text-slate-950">{value}</p>
          </article>
        ))}
      </section>

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1.15fr)_minmax(380px,0.85fr)]">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.05)] sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-700">Sales</p>
              <h2 className="mt-1 font-bold text-slate-950">Top products by item revenue</h2>
            </div>
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          {topProducts.length ? (
            <>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3">
                  <p className="text-xs font-semibold text-slate-400">Chart revenue</p>
                  <p className="mt-1 text-lg font-bold text-slate-950">{formatMoney(chartRevenue)}</p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3">
                  <p className="text-xs font-semibold text-slate-400">Units sold</p>
                  <p className="mt-1 text-lg font-bold text-slate-950">{chartUnits}</p>
                </div>
              </div>
              <div className="mt-4 h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topProducts}
                    layout="vertical"
                    margin={{ top: 8, right: 52, left: 8, bottom: 8 }}
                  >
                    <XAxis
                      type="number"
                      tickFormatter={formatCompactMoney}
                      tick={{ fill: '#94a3b8', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={118}
                      tick={{ fill: '#475569', fontSize: 12, fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#f1f5f9', radius: 8 }}
                      content={<ProductRevenueTooltip />}
                    />
                    <Bar
                      dataKey="revenue"
                      radius={[0, 10, 10, 0]}
                      barSize={18}
                      background={{ fill: '#f1f5f9', radius: 10 }}
                    >
                      {topProducts.map((product, index) => (
                        <Cell key={product._id || product.name || index} fill={chartColors[index]} />
                      ))}
                      <LabelList
                        dataKey="revenue"
                        position="right"
                        formatter={formatCompactMoney}
                        style={{ fill: '#334155', fontSize: 11, fontWeight: 700 }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <div className="mt-5 flex h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 text-center">
              <ShoppingBag className="h-6 w-6 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-500">
                No product sales in this date range.
              </p>
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.05)] sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-sky-700">Latest</p>
              <h2 className="mt-1 font-bold text-slate-950">Recent orders</h2>
            </div>
            <Link
              to="/admin/orders"
              className="flex items-center gap-1 text-sm font-bold text-emerald-700 hover:text-emerald-800"
            >
              View all
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-5 divide-y divide-slate-100">
            {(data.recentOrders || []).map((order) => (
              <Link
                key={order._id}
                to={`/admin/orders/${order._id}`}
                className="group flex items-center justify-between gap-4 py-4 first:pt-1"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                    {order.orderNumber}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatMoney(order.pricing?.grandTotal)}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold ${statusStyles(order.paymentStatus)}`}>
                  {order.paymentStatus || 'pending'}
                </span>
              </Link>
            ))}
            {!data.recentOrders?.length && (
              <p className="py-12 text-center text-sm text-slate-500">
                No orders in this date range.
              </p>
            )}
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_12px_36px_rgba(15,23,42,0.05)]">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-amber-700">Inventory</p>
            <h2 className="mt-1 font-bold text-slate-950">Low stock</h2>
          </div>
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-700">
            <PackageX className="h-5 w-5" />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-[0.08em] text-slate-400">
                <th className="px-5 pb-3 pt-5 font-bold sm:px-6">Product</th>
                <th className="px-5 pb-3 pt-5 font-bold sm:px-6">SKU</th>
                <th className="px-5 pb-3 pt-5 font-bold sm:px-6">Available</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data.lowStock || []).map((row) => (
                <tr key={`${row.productId}-${row.sku}`}>
                  <td className="px-5 py-4 font-semibold text-slate-800 sm:px-6">{row.productName}</td>
                  <td className="px-5 py-4 font-mono text-xs text-slate-500 sm:px-6">{row.sku}</td>
                  <td className="px-5 py-4 sm:px-6">
                    <span className="inline-flex min-w-8 justify-center rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">
                      {row.available}
                    </span>
                  </td>
                </tr>
              ))}
              {!data.lowStock?.length && (
                <tr>
                  <td colSpan="3" className="py-10 text-center text-slate-500">
                    No low-stock variants.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
