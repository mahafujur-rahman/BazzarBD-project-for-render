import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z as zod } from 'zod'

function createSchema(requireEmail) {
  return zod.object({
    label: zod.string().optional(),
    recipientName: zod.string().min(2),
    email: requireEmail
      ? zod.string().email('Enter a valid email address')
      : zod.string().email('Enter a valid email address').optional().or(zod.literal('')),
    phone: zod.string().regex(
      /^(01[3-9]\d{8}|\+8801[3-9]\d{8})$/,
      'Enter a Bangladesh mobile number (01XXXXXXXXX or +8801XXXXXXXXX)',
    ),
    division: zod.string().min(2),
    district: zod.string().min(2),
    upazila: zod.string().min(2),
    area: zod.string().min(2),
    postalCode: zod.string().optional(),
    fullAddress: zod.string().min(5),
    deliveryInstructions: zod.string().optional(),
    isDefault: zod.boolean().optional(),
  })
}

export default function AddressForm({
  defaultValues,
  onSubmit,
  submitLabel = 'Save address',
  requireEmail = false,
  appearance = 'default',
}) {
  const isCheckout = appearance === 'checkout'
  const isStyled = isCheckout || appearance === 'management'
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(createSchema(requireEmail)),
    defaultValues,
  })

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className={`grid gap-4 sm:grid-cols-2 ${isStyled ? 'gap-y-5' : ''}`}
    >
      {[
        ['label', 'Label'],
        ['recipientName', 'Recipient name'],
        ['phone', 'Phone'],
        ...(requireEmail ? [['email', 'Email']] : []),
        ['division', 'Division'],
        ['district', 'District'],
        ['upazila', 'Upazila'],
        ['area', 'Area'],
        ['postalCode', 'Postal code'],
      ].map(([name, label]) => (
        <label
          key={name}
          className={`block text-sm font-semibold ${
            isStyled ? 'text-slate-700' : ''
          }`}
        >
          {label}
          <input
            {...register(name)}
            type={name === 'email' ? 'email' : undefined}
            className={
              isStyled
                ? 'mt-2 h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100'
                : 'mt-1 w-full rounded border px-3 py-2'
            }
          />
          {formState.errors[name] && (
            <span className="mt-1 block text-xs text-red-600" role="alert">
              {formState.errors[name].message || `Enter ${label.toLowerCase()}`}
            </span>
          )}
        </label>
      ))}
      <label className={`block text-sm font-semibold sm:col-span-2 ${isStyled ? 'text-slate-700' : ''}`}>
        Full address
        <textarea
          {...register('fullAddress')}
          className={
            isStyled
              ? 'mt-2 min-h-24 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100'
              : 'mt-1 w-full rounded border px-3 py-2'
          }
        />
        {formState.errors.fullAddress && (
          <span className="mt-1 block text-xs text-red-600" role="alert">
            Enter a complete delivery address.
          </span>
        )}
      </label>
      <label className={`block text-sm font-semibold sm:col-span-2 ${isStyled ? 'text-slate-700' : ''}`}>
        Delivery instructions
        <input
          {...register('deliveryInstructions')}
          className={
            isStyled
              ? 'mt-2 h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100'
              : 'mt-1 w-full rounded border px-3 py-2'
          }
        />
      </label>
      <label className={`flex items-center gap-2 text-sm sm:col-span-2 ${isStyled ? 'font-medium text-slate-600' : ''}`}>
        <input
          type="checkbox"
          {...register('isDefault')}
          className={isStyled ? 'h-4 w-4 rounded border-slate-300 accent-emerald-700 focus:ring-emerald-500' : ''}
        />
        Make default
      </label>
      <button
        disabled={formState.isSubmitting}
        className={
          isStyled
            ? 'group flex h-12 items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 text-sm font-bold text-white shadow-md transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2'
            : 'rounded bg-emerald-700 px-4 py-2 text-white sm:col-span-2'
        }
      >
        {formState.isSubmitting ? 'Saving...' : submitLabel}
      </button>
    </form>
  )
}
