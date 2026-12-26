import { useState } from 'react'
import { toast } from 'sonner'
import CouponForm from '../components/CouponForm.jsx'
import {
  useAdminCoupons,
  useArchiveCoupon,
} from '../hooks/useCoupons.js'
import AdminPageHeader from '../components/AdminPageHeader.jsx'
import {
  BadgePercent,
  CalendarDays,
  Pencil,
  Ticket,
  TicketCheck,
  Trash2,
} from 'lucide-react'

export default function AdminCoupons() {
  const [editing, setEditing] = useState(null)
  const { data = [], isLoading, isError } = useAdminCoupons()
  const archive = useArchiveCoupon()

  if (isLoading) return <AdminPageHeader eyebrow="Promotions" title="Coupons" description="Loading coupons..." />
  if (isError) return <div role="alert" className="rounded-3xl border border-red-200 bg-white p-8 text-red-700">Unable to load coupons.</div>

  const activeCount = data.filter((item) => item.status === 'active').length
  const totalUses = data.reduce((sum, item) => sum + (item.usedCount || 0), 0)

  return (
    <div className="space-y-6">
      <AdminPageHeader eyebrow="Promotions" title="Coupons" description="Create and manage discount rules, validity windows, and usage limits." />

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ['All coupons', data.length, Ticket, 'bg-violet-50 text-violet-700'],
          ['Active', activeCount, TicketCheck, 'bg-emerald-50 text-emerald-700'],
          ['Total uses', totalUses, BadgePercent, 'bg-amber-50 text-amber-700'],
        ].map(([label, value, Icon, tone]) => (
          <div key={label} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className={`grid h-10 w-10 place-items-center rounded-xl ${tone}`}>
                <Icon size={19} />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
                <p className="text-2xl font-black text-slate-950">{value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_16px_45px_rgba(15,23,42,0.06)]">
        <CouponForm coupon={editing} onDone={() => setEditing(null)} />
      </div>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">Promotion library</p>
            <h2 className="mt-1 text-xl font-black text-slate-950">Coupon list</h2>
          </div>
          <p className="text-sm text-slate-500">{data.length} coupon{data.length === 1 ? '' : 's'}</p>
        </div>

        {!data.length && (
          <p className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-slate-500">
            No active or inactive coupons yet.
          </p>
        )}

        {data.map((coupon) => (
          <article
            key={coupon._id}
            className="group flex flex-col justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.05)] transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-[0_18px_45px_rgba(15,23,42,0.08)] sm:flex-row sm:items-center"
          >
            <div className="flex min-w-0 items-start gap-4">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-100 to-emerald-100 text-violet-700">
                <Ticket size={22} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-lg font-black tracking-wide text-slate-950">{coupon.code}</p>
                  <span className={`rounded-full border px-2.5 py-1 text-xs font-bold capitalize ${coupon.status === 'active' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-100 text-slate-600'}`}>
                    {coupon.status}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600">
                  {coupon.discountType === 'percentage'
                    ? `${coupon.discountValue}% off`
                    : `৳${coupon.discountValue} off`}
                  <span className="mx-2 text-slate-300">•</span>
                  {coupon.usedCount || 0} used{coupon.usageLimit ? ` of ${coupon.usageLimit}` : ''}
                </p>
                {(coupon.startsAt || coupon.expiresAt) && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
                    <CalendarDays size={13} />
                    {coupon.startsAt ? new Date(coupon.startsAt).toLocaleDateString() : 'No start'}
                    {' — '}
                    {coupon.expiresAt ? new Date(coupon.expiresAt).toLocaleDateString() : 'No expiry'}
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 gap-2">
              <button
                onClick={() => setEditing(coupon)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
              >
                <Pencil size={15} />Edit
              </button>
              <button
                onClick={() =>
                  archive.mutate(coupon._id, {
                    onSuccess: () => toast.success('Coupon archived'),
                    onError: (error) => toast.error(error.response?.data?.message || 'Unable to archive coupon'),
                  })
                }
                disabled={archive.isPending}
                className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-3.5 py-2.5 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 size={15} />Archive
              </button>
            </div>
          </article>
        ))}
      </section>
    </div>
  )
}
