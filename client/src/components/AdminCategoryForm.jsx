import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  FileText,
  FolderTree,
  Image,
  Layers3,
  Link2,
  Save,
  SortAsc,
  Tag,
} from 'lucide-react'
import { adminApi } from '../services/adminService.js'
import { useAdminMutation } from '../hooks/useAdmin.js'

const categorySchema = z.object({
  name: z.string().trim().min(2),
  slug: z.string().trim().min(2),
  description: z.string().optional(),
  parentCategory: z.string().optional(),
  sortOrder: z.number().int().min(0),
  imageUrl: z.string().optional(),
  imagePublicId: z.string().optional(),
  status: z.enum(['active', 'inactive', 'archived']).optional(),
}).superRefine((values, context) => {
  if (Boolean(values.imageUrl) !== Boolean(values.imagePublicId)) {
    context.addIssue({ code: 'custom', path: ['imageUrl'], message: 'Image URL and public ID must both be supplied' })
  }
  if (values.imageUrl && !z.string().url().safeParse(values.imageUrl).success) {
    context.addIssue({ code: 'custom', path: ['imageUrl'], message: 'Enter a valid image URL' })
  }
})

function Field({ label, icon: Icon, error, children, className = '' }) {
  return (
    <label className={`block text-sm font-bold text-slate-700 ${className}`}>
      <span className="flex items-center gap-2">
        <Icon size={15} className="text-slate-400" />
        {label}
      </span>
      <div className="mt-2">{children}</div>
      {error && <span role="alert" className="mt-1 block text-xs text-red-600">{error}</span>}
    </label>
  )
}

export default function AdminCategoryForm({ category, categories, onDone }) {
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: '', slug: '', description: '', parentCategory: '', sortOrder: 0,
      imageUrl: '', imagePublicId: '', status: 'active',
    },
  })
  const mutation = useAdminMutation(async (values) => {
    const payload = {
      name: values.name,
      slug: values.slug,
      description: values.description || '',
      parentCategory: values.parentCategory || null,
      sortOrder: values.sortOrder,
      image: values.imageUrl ? { url: values.imageUrl, publicId: values.imagePublicId } : null,
      ...(category ? {} : { status: values.status }),
    }
    return category
      ? adminApi.updateCategory(category._id, payload)
      : adminApi.createCategory(payload)
  }, ['admin-categories', 'admin-products'])

  useEffect(() => {
    reset(category ? {
      name: category.name || '',
      slug: category.slug || '',
      description: category.description || '',
      parentCategory: category.parentCategory?._id || category.parentCategory || '',
      sortOrder: Number(category.sortOrder || 0),
      imageUrl: category.image?.url || '',
      imagePublicId: category.image?.publicId || '',
      status: category.status || 'active',
    } : {
      name: '', slug: '', description: '', parentCategory: '', sortOrder: 0,
      imageUrl: '', imagePublicId: '', status: 'active',
    })
  }, [category, reset])

  const inputClass = 'h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100'

  return (
    <form
      onSubmit={handleSubmit((values) => mutation.mutate(values, {
        onSuccess: () => {
          toast.success(category ? 'Category updated' : 'Category created')
          if (!category) reset()
          onDone?.()
        },
      }))}
      className="p-5 sm:p-6"
    >
      <div className="flex items-start gap-3 border-b border-slate-100 pb-5">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-100 to-sky-100 text-emerald-700">
          <FolderTree size={22} />
        </div>
        <div>
          <h2 className="text-lg font-black text-slate-950">{category ? 'Edit category' : 'Create category'}</h2>
          <p className="mt-1 text-sm text-slate-500">{category ? 'Update this category without changing existing product links.' : 'Add a structured category to the storefront catalog.'}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <Field label="Name" icon={Tag} error={errors.name?.message}>
          <input {...register('name')} className={inputClass} />
        </Field>
        <Field label="Slug" icon={Link2} error={errors.slug?.message}>
          <input {...register('slug')} className={inputClass} />
        </Field>
        <Field label="Parent category" icon={Layers3}>
          <select {...register('parentCategory')} className={inputClass}>
            <option value="">Top-level category</option>
            {categories.filter((item) => item._id !== category?._id && item.status !== 'archived').map((item) => (
              <option key={item._id} value={item._id}>{item.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Sort order" icon={SortAsc}>
          <input type="number" min="0" step="1" {...register('sortOrder', { valueAsNumber: true })} className={inputClass} />
        </Field>
        <Field label="Description" icon={FileText} className="sm:col-span-2">
          <textarea rows={3} {...register('description')} className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-normal text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100" />
        </Field>
        <Field label="Image URL" icon={Image} error={errors.imageUrl?.message}>
          <input type="url" {...register('imageUrl')} className={inputClass} />
        </Field>
        <Field label="Image public ID" icon={Image}>
          <input {...register('imagePublicId')} className={inputClass} />
        </Field>
        {!category && (
          <Field label="Status" icon={Layers3}>
            <select {...register('status')} className={inputClass}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </Field>
        )}
      </div>

      {category?.image?.url && (
        <div className="mt-5 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <img src={category.image.url} alt={`${category.name} category`} className="h-16 w-16 rounded-xl object-cover" />
          <div>
            <p className="text-sm font-bold text-slate-900">Current category image</p>
            <p className="mt-1 text-xs text-slate-500">The existing image remains unless you replace it above.</p>
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
        {category && <button type="button" onClick={onDone} className="h-11 rounded-xl border border-slate-200 px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-50">Cancel edit</button>}
        <button disabled={mutation.isPending} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-black text-white shadow-lg shadow-emerald-700/20 transition hover:bg-emerald-800 disabled:opacity-50">
          <Save size={16} />
          {mutation.isPending ? 'Saving…' : category ? 'Save category' : 'Create category'}
        </button>
      </div>
    </form>
  )
}
