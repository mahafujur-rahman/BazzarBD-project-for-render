import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  BadgeDollarSign,
  CreditCard,
  Globe2,
  MapPin,
  Save,
  Settings2,
  Share2,
  Store,
} from 'lucide-react'
import AdminPageHeader from '../components/AdminPageHeader.jsx'
import { useAdminMutation, useAdminSettings } from '../hooks/useAdmin.js'
import { adminApi } from '../services/adminService.js'

const settingsSchema = z.object({
  storeName: z.string().trim().min(1).max(120),
  contactEmail: z.string().optional().refine((value) => !value || z.string().email().safeParse(value).success),
  contactPhone: z.string().max(20).optional(),
  logoUrl: z.string().optional().refine((value) => !value || z.string().url().safeParse(value).success),
  minimumOrderAmount: z.number().int().min(0),
  lowStockThreshold: z.number().int().min(0),
  deliveryFee: z.number().int().min(0),
  deliveryDaysMin: z.number().int().min(1),
  deliveryDaysMax: z.number().int().min(1),
  enabledPaymentMethods: z.array(z.enum(['cod', 'sslcommerz'])).min(1, 'Enable at least one payment method'),
  seo: z.object({
    title: z.string().max(160).optional(),
    description: z.string().max(320).optional(),
    keywordsText: z.string().optional(),
  }),
  socialLinks: z.object({
    facebook: z.string().optional().refine((value) => !value || z.string().url().safeParse(value).success),
    instagram: z.string().optional().refine((value) => !value || z.string().url().safeParse(value).success),
    youtube: z.string().optional().refine((value) => !value || z.string().url().safeParse(value).success),
  }),
}).refine((values) => values.deliveryDaysMax >= values.deliveryDaysMin, {
  message: 'Maximum delivery days must be at least the minimum',
  path: ['deliveryDaysMax'],
}).transform((values) => ({
  ...values,
  seo: {
    title: values.seo.title,
    description: values.seo.description,
    keywords: values.seo.keywordsText?.split(',').map((word) => word.trim()).filter(Boolean) || [],
  },
}))

function Field({ label, error, children, className = '' }) {
  return (
    <label className={`block text-sm font-bold text-slate-700 ${className}`}>
      {label}
      <div className="mt-2">{children}</div>
      {error && <span role="alert" className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  )
}

function SectionHeading({ icon: Icon, title, description }) {
  return (
    <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
        <Icon size={19} />
      </div>
      <div>
        <h2 className="text-base font-black text-slate-950">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
    </div>
  )
}

function StoreSettingsForm({ settings, isLoading, isError, refetch }) {
  const mutation = useAdminMutation((payload) => adminApi.updateSettings(payload), ['admin-settings'])
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      storeName: '', contactEmail: '', contactPhone: '', logoUrl: '', minimumOrderAmount: 0,
      lowStockThreshold: 5, deliveryFee: 60, deliveryDaysMin: 2, deliveryDaysMax: 3,
      enabledPaymentMethods: ['cod', 'sslcommerz'],
      seo: { title: '', description: '', keywordsText: '' },
      socialLinks: { facebook: '', instagram: '', youtube: '' },
    },
  })

  useEffect(() => {
    if (!settings) return
    reset({
      storeName: settings.storeName || '',
      contactEmail: settings.contactEmail || '',
      contactPhone: settings.contactPhone || '',
      logoUrl: settings.logoUrl || '',
      minimumOrderAmount: settings.minimumOrderAmount || 0,
      lowStockThreshold: settings.lowStockThreshold ?? 5,
      deliveryFee: settings.deliveryFee ?? 60,
      deliveryDaysMin: settings.deliveryDaysMin ?? 2,
      deliveryDaysMax: settings.deliveryDaysMax ?? 3,
      enabledPaymentMethods: settings.enabledPaymentMethods || [],
      seo: { ...settings.seo, keywordsText: settings.seo?.keywords?.join(', ') || '' },
      socialLinks: {
        facebook: settings.socialLinks?.facebook || '',
        instagram: settings.socialLinks?.instagram || '',
        youtube: settings.socialLinks?.youtube || '',
      },
    })
  }, [settings, reset])

  if (isLoading) {
    return <p role="status" className="rounded-3xl bg-white p-8 text-slate-600">Loading store settings…</p>
  }
  if (isError) {
    return (
      <div role="alert" className="rounded-3xl border border-red-200 bg-white p-8 text-red-700">
        Unable to load settings. <button onClick={() => refetch()} className="underline">Try again</button>
      </div>
    )
  }

  const inputClass = 'h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100'

  return (
    <form
      onSubmit={handleSubmit((payload) =>
        mutation.mutate(payload, {
          onSuccess: () => toast.success('Store settings updated'),
        }),
      )}
      className="space-y-5"
    >
      <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.05)] sm:p-6">
        <SectionHeading icon={Store} title="Store identity" description="Public store details shown across the storefront." />
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field label="Store name" error={errors.storeName?.message}>
            <input {...register('storeName')} className={inputClass} />
          </Field>
          <Field label="Contact email" error={errors.contactEmail?.message}>
            <input type="email" {...register('contactEmail')} className={inputClass} />
          </Field>
          <Field label="Contact phone">
            <input {...register('contactPhone')} className={inputClass} />
          </Field>
          <Field label="Logo URL" error={errors.logoUrl?.message}>
            <input type="url" {...register('logoUrl')} className={inputClass} />
          </Field>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.05)] sm:p-6">
        <SectionHeading icon={Settings2} title="Commerce controls" description="Order thresholds and inventory alerts." />
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field label="Minimum order amount (BDT)">
            <input type="number" min="0" step="1" {...register('minimumOrderAmount', { valueAsNumber: true })} className={inputClass} />
          </Field>
          <Field label="Low stock threshold">
            <input type="number" min="0" step="1" {...register('lowStockThreshold', { valueAsNumber: true })} className={inputClass} />
          </Field>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.05)] sm:p-6">
        <SectionHeading icon={MapPin} title="Nationwide delivery" description="Flat delivery pricing and estimated delivery range." />
        <div className="mt-5 grid gap-5 sm:grid-cols-3">
          <Field label="Flat delivery fee (BDT)" error={errors.deliveryFee?.message}>
            <input type="number" min="0" step="1" {...register('deliveryFee', { valueAsNumber: true })} className={inputClass} />
          </Field>
          <Field label="Estimated minimum days" error={errors.deliveryDaysMin?.message}>
            <input type="number" min="1" step="1" {...register('deliveryDaysMin', { valueAsNumber: true })} className={inputClass} />
          </Field>
          <Field label="Estimated maximum days" error={errors.deliveryDaysMax?.message}>
            <input type="number" min="1" step="1" {...register('deliveryDaysMax', { valueAsNumber: true })} className={inputClass} />
          </Field>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.05)] sm:p-6">
        <SectionHeading icon={CreditCard} title="Enabled payment methods" description="Choose which checkout options customers can use." />
        <fieldset className="mt-5 grid gap-3 sm:grid-cols-2">
          <legend className="sr-only">Enabled payment methods</legend>
          {[
            ['cod', 'Cash on delivery', 'Pay when the order arrives'],
            ['sslcommerz', 'SSLCommerz', 'Secure online payment'],
          ].map(([value, title, description]) => (
            <label key={value} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-emerald-300 hover:bg-emerald-50/40">
              <input
                type="checkbox"
                value={value}
                aria-label={title}
                {...register('enabledPaymentMethods')}
                className="mt-1 h-4 w-4 accent-emerald-700"
              />
              <div>
                <p className="text-sm font-bold text-slate-900">{title}</p>
                <p className="mt-1 text-xs text-slate-500">{description}</p>
              </div>
            </label>
          ))}
        </fieldset>
        {errors.enabledPaymentMethods && <p role="alert" className="mt-3 text-sm text-red-700">{errors.enabledPaymentMethods.message}</p>}
      </section>

      <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.05)] sm:p-6">
        <SectionHeading icon={Globe2} title="SEO & discovery" description="Search metadata and storefront keywords." />
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field label="SEO title">
            <input {...register('seo.title')} className={inputClass} />
          </Field>
          <Field label="SEO keywords">
            <input {...register('seo.keywordsText')} placeholder="comma, separated, keywords" className={inputClass} />
          </Field>
          <Field label="SEO description" className="sm:col-span-2">
            <textarea rows={3} {...register('seo.description')} className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-normal text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100" />
          </Field>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.05)] sm:p-6">
        <SectionHeading icon={Share2} title="Social links" description="Optional storefront social profiles." />
        <div className="mt-5 grid gap-5 sm:grid-cols-3">
          <Field label="Facebook URL"><input type="url" {...register('socialLinks.facebook')} className={inputClass} /></Field>
          <Field label="Instagram URL"><input type="url" {...register('socialLinks.instagram')} className={inputClass} /></Field>
          <Field label="YouTube URL"><input type="url" {...register('socialLinks.youtube')} className={inputClass} /></Field>
        </div>
      </section>

      <div className="flex flex-col gap-3 rounded-3xl border border-slate-200/80 bg-slate-950 p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <BadgeDollarSign size={21} className="mt-0.5 text-emerald-300" />
          <div>
            <p className="text-sm font-bold">Gateway credentials stay server-only</p>
            <p className="mt-1 text-xs text-slate-400">Secrets are never exposed on this page.</p>
          </div>
        </div>
        <button disabled={mutation.isPending} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 text-sm font-black text-slate-950 shadow-lg shadow-emerald-950/20 transition hover:bg-emerald-400 disabled:opacity-50">
          <Save size={16} />
          {mutation.isPending ? 'Saving…' : 'Save store settings'}
        </button>
      </div>
    </form>
  )
}

export default function AdminSettings() {
  const settings = useAdminSettings()
  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Configuration"
        title="Store settings"
        description="Update public store information, commerce thresholds, nationwide delivery pricing, payment methods, SEO and social links."
      />
      <StoreSettingsForm
        settings={settings.data}
        isLoading={settings.isLoading}
        isError={settings.isError}
        refetch={settings.refetch}
      />
    </div>
  )
}
