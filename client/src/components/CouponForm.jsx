import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  BadgePercent,
  CalendarDays,
  CircleDollarSign,
  FileText,
  Save,
  TicketPercent,
  Users,
} from 'lucide-react'
import { useCreateCoupon, useUpdateCoupon } from '../hooks/useCoupons.js'

const optionalInteger = z.preprocess(
  (value) => value === '' || value === null ? undefined : value === undefined ? undefined : Number(value),
  z.number().int().nonnegative().optional(),
)
const optionalPositiveInteger = z.preprocess(
  (value) => value === '' || value === null ? undefined : value === undefined ? undefined : Number(value),
  z.number().int().min(1).optional(),
)

const schema = z.object({
  code: z.string().trim().min(2).max(50).regex(/^[A-Za-z0-9_-]+$/).transform((value) => value.toUpperCase()),
  description: z.string().trim().max(500),
  discountType: z.enum(['fixed', 'percentage']),
  discountValue: z.coerce.number().int().min(1),
  minimumOrderAmount: z.coerce.number().int().nonnegative(),
  maximumDiscount: optionalInteger,
  usageLimit: optionalPositiveInteger,
  perUserLimit: optionalPositiveInteger,
  startsAt: z.string(),
  expiresAt: z.string(),
  status: z.enum(['active', 'inactive', 'archived']),
}).superRefine((coupon, context) => {
  if (coupon.discountType === 'percentage' && coupon.discountValue > 100) {
    context.addIssue({ code: 'custom', path: ['discountValue'], message: 'Percentage discount cannot exceed 100' })
  }
  if (coupon.startsAt && coupon.expiresAt && new Date(coupon.expiresAt) <= new Date(coupon.startsAt)) {
    context.addIssue({ code: 'custom', path: ['expiresAt'], message: 'Expiry must be after the start date' })
  }
})

function localDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formValues(coupon) {
  return {
    code: coupon?.code || '',
    description: coupon?.description || '',
    discountType: coupon?.discountType || 'fixed',
    discountValue: coupon?.discountValue ?? 1,
    minimumOrderAmount: coupon?.minimumOrderAmount ?? 0,
    maximumDiscount: coupon?.maximumDiscount ?? '',
    usageLimit: coupon?.usageLimit ?? '',
    perUserLimit: coupon?.perUserLimit ?? '',
    startsAt: localDateTime(coupon?.startsAt),
    expiresAt: localDateTime(coupon?.expiresAt),
    status: coupon?.status || 'active',
  }
}

export default function CouponForm({ coupon, onDone }) {
  const create = useCreateCoupon()
  const update = useUpdateCoupon()
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: formValues(coupon),
  })
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = form

  useEffect(() => {
    reset(formValues(coupon))
  }, [coupon, reset])

  async function submit(values) {
    const payload = {
      ...values,
      startsAt: values.startsAt ? new Date(values.startsAt).toISOString() : undefined,
      expiresAt: values.expiresAt ? new Date(values.expiresAt).toISOString() : undefined,
    }
    try {
      if (coupon) {
        await update.mutateAsync({ id: coupon._id, payload })
      } else {
        await create.mutateAsync(payload)
      }
      toast.success(coupon ? 'Coupon updated' : 'Coupon created')
      reset(formValues(null))
      onDone?.()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Coupon save failed')
    }
  }

  const saving = isSubmitting || create.isPending || update.isPending
  const fields = [
    ['code', 'Coupon code'],
    ['discountValue', 'Discount value'],
    ['minimumOrderAmount', 'Minimum order amount (BDT)'],
    ['maximumDiscount', 'Maximum discount (BDT)'],
    ['usageLimit', 'Global usage limit'],
    ['perUserLimit', 'Per-customer limit'],
  ]
  const fieldIcons = {
    code: TicketPercent,
    discountValue: BadgePercent,
    minimumOrderAmount: CircleDollarSign,
    maximumDiscount: CircleDollarSign,
    usageLimit: Users,
    perUserLimit: Users,
  }
  const inputClass = 'mt-2 h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100'

  return (
    <form onSubmit={handleSubmit(submit)} className="p-5 sm:p-6">
      <div className="flex items-start gap-3 border-b border-slate-100 pb-5">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-100 to-emerald-100 text-violet-700">
          <TicketPercent size={22} />
        </div>
        <div>
          <h2 className="text-lg font-black text-slate-950">{coupon ? 'Edit coupon' : 'Create a coupon'}</h2>
          <p className="mt-1 text-sm text-slate-500">{coupon ? 'Update this promotion without changing existing usage history.' : 'Add a promotion rule for the storefront.'}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {fields.map(([name, label]) => {
          const Icon = fieldIcons[name]
          return (
            <label key={name} className="text-sm font-bold text-slate-700">
              <span className="flex items-center gap-2"><Icon size={15} className="text-slate-400" />{label}</span>
              <input
                {...register(name)}
                type={name === 'code' ? 'text' : 'number'}
                min={name === 'code' ? undefined : name === 'minimumOrderAmount' || name === 'maximumDiscount' ? 0 : 1}
                step={name === 'code' ? undefined : 1}
                aria-invalid={Boolean(errors[name])}
                className={inputClass}
              />
              {errors[name] && <span role="alert" className="mt-1 block text-xs text-red-600">{errors[name].message}</span>}
            </label>
          )
        })}

        <label className="text-sm font-bold text-slate-700">
          Discount type
          <select {...register('discountType')} className={inputClass}>
            <option value="fixed">Fixed amount</option>
            <option value="percentage">Percentage</option>
          </select>
        </label>
        <label className="text-sm font-bold text-slate-700">
          Status
          <select {...register('status')} className={inputClass}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <label className="text-sm font-bold text-slate-700">
          <span className="flex items-center gap-2"><CalendarDays size={15} className="text-slate-400" />Starts at</span>
          <input {...register('startsAt')} type="datetime-local" className={inputClass} />
        </label>
        <label className="text-sm font-bold text-slate-700">
          <span className="flex items-center gap-2"><CalendarDays size={15} className="text-slate-400" />Expires at</span>
          <input {...register('expiresAt')} type="datetime-local" className={inputClass} />
          {errors.expiresAt && <span role="alert" className="mt-1 block text-xs text-red-600">{errors.expiresAt.message}</span>}
        </label>
        <label className="text-sm font-bold text-slate-700 sm:col-span-2">
          <span className="flex items-center gap-2"><FileText size={15} className="text-slate-400" />Description</span>
          <textarea {...register('description')} maxLength={500} rows={3} className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-normal text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100" />
        </label>
      </div>

      <div className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
        {coupon && <button type="button" onClick={() => onDone?.()} className="h-11 rounded-xl border border-slate-200 px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-50">Cancel edit</button>}
        <button disabled={saving} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-black text-white shadow-lg shadow-emerald-700/20 transition hover:bg-emerald-800 disabled:opacity-50">
          <Save size={16} />
          {saving ? 'Saving...' : coupon ? 'Update coupon' : 'Create coupon'}
        </button>
      </div>
    </form>
  )
}
