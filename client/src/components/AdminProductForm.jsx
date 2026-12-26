import { useEffect } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Plus, Trash2, Upload } from 'lucide-react'
import { useAdminCategories, useAdminMutation } from '../hooks/useAdmin.js'
import { adminApi } from '../services/adminService.js'

const variantSchema = z.object({
  _id: z.string().optional(),
  sku: z.string().trim().min(1, 'SKU is required'),
  price: z.number().int().positive('Price must be a positive BDT amount'),
  compareAtPrice: z.string().optional().refine(
    (value) => !value || (Number.isInteger(Number(value)) && Number(value) > 0),
    'Compare price must be a positive integer',
  ),
  stockOnHand: z.number().int().min(0),
  reservedQty: z.number().int().min(0),
  lowStockThreshold: z.number().int().min(0),
  isActive: z.boolean(),
  attributes: z.array(z.object({
    name: z.string().trim().min(1, 'Attribute name is required'),
    value: z.string().trim().min(1, 'Attribute value is required'),
  })),
}).refine((variant) => variant.reservedQty <= variant.stockOnHand, {
  message: 'Reserved stock cannot exceed stock on hand',
  path: ['reservedQty'],
})

const productSchema = z.object({
  name: z.string().trim().min(2),
  slug: z.string().trim().min(2),
  description: z.string().trim().min(1),
  shortDescription: z.string().optional(),
  category: z.string().min(1, 'Select a category'),
  brand: z.string().optional(),
  status: z.enum(['draft', 'active', 'archived']),
  isFeatured: z.boolean(),
  variants: z.array(variantSchema).min(1, 'Add at least one variant'),
  images: z.array(z.object({
    url: z.string().url(),
    publicId: z.string().min(1),
    alt: z.string().optional(),
    isPrimary: z.boolean(),
    sortOrder: z.number().int().min(0),
  })).max(5),
}).transform((values) => ({
  ...values,
  variants: values.variants.map((variant) => ({
    ...variant,
    compareAtPrice: variant.compareAtPrice ? Number(variant.compareAtPrice) : undefined,
  })),
}))

function VariantAttributes({ control, register, variantIndex, errors }) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: `variants.${variantIndex}.attributes`,
  })
  return (
    <div className="sm:col-span-2">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-medium">Variant attributes</p>
        <button
          type="button"
          onClick={() => append({ name: '', value: '' })}
          className="inline-flex items-center gap-1 text-sm text-emerald-800"
        >
          <Plus size={16} /> Add attribute
        </button>
      </div>
      {fields.map((field, index) => (
        <div key={field.id} className="mb-2 grid grid-cols-[1fr_1fr_auto] gap-2">
          <input
            aria-label={`Variant ${variantIndex + 1} attribute name ${index + 1}`}
            {...register(`variants.${variantIndex}.attributes.${index}.name`)}
            placeholder="Name (e.g. Size)"
            className="min-w-0 rounded border px-3 py-2"
          />
          <input
            aria-label={`Variant ${variantIndex + 1} attribute value ${index + 1}`}
            {...register(`variants.${variantIndex}.attributes.${index}.value`)}
            placeholder="Value (e.g. Large)"
            className="min-w-0 rounded border px-3 py-2"
          />
          <button type="button" aria-label="Remove attribute" onClick={() => remove(index)} className="rounded border p-2 text-red-700">
            <Trash2 size={16} />
          </button>
        </div>
      ))}
      {errors?.message && <p className="text-sm text-red-700">{errors.message}</p>}
    </div>
  )
}

export default function AdminProductForm({ product }) {
  const navigate = useNavigate()
  const { data: categories = [], isLoading: categoriesLoading, isError: categoriesError } = useAdminCategories()
  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: '', slug: '', description: '', shortDescription: '', category: '',
      brand: '', status: 'draft', isFeatured: false, variants: [], images: [],
    },
  })
  const variants = useFieldArray({ control, name: 'variants' })
  const images = useFieldArray({ control, name: 'images' })
  const mutation = useAdminMutation(
    async (payload) => {
      if (!product) return adminApi.createProduct(payload)
      const { status, ...editableFields } = payload
      const updated = await adminApi.updateProduct(product._id, editableFields)
      if (status !== product.status) {
        await adminApi.updateProductStatus(product._id, status)
      }
      return updated
    },
    ['admin-products', 'admin-product'],
  )

  useEffect(() => {
    if (!product) return
    reset({
      name: product.name || '',
      slug: product.slug || '',
      description: product.description || '',
      shortDescription: product.shortDescription || '',
      category: product.category?._id || product.category || '',
      brand: product.brand || '',
      status: product.status || 'draft',
      isFeatured: Boolean(product.isFeatured),
      variants: (product.variants || []).map((variant) => ({
        ...variant,
        _id: variant._id,
        compareAtPrice: variant.compareAtPrice ? String(variant.compareAtPrice) : '',
        attributes: variant.attributes || [],
      })),
      images: (product.images || []).map((image) => ({
        ...image,
        isPrimary: Boolean(image.isPrimary),
        sortOrder: Number(image.sortOrder || 0),
      })),
    })
  }, [product, reset])

  function submit(values) {
    const payload = {
      ...values,
      variants: values.variants.map((variant) => {
        const clean = {
          _id: variant._id,
          sku: variant.sku,
          price: variant.price,
          compareAtPrice: variant.compareAtPrice,
          lowStockThreshold: variant.lowStockThreshold,
          isActive: variant.isActive,
          attributes: variant.attributes,
        }
        if (!product) {
          clean.stockOnHand = variant.stockOnHand
          clean.reservedQty = variant.reservedQty
        }
        return Object.fromEntries(Object.entries(clean).filter(([, value]) => value !== undefined))
      }),
      images: values.images.map(({ url, publicId, alt, isPrimary, sortOrder }) => ({
        url, publicId, alt, isPrimary, sortOrder,
      })),
    }
    if (!product) payload.variants.forEach((variant) => delete variant._id)
    mutation.mutate(payload, {
      onSuccess: () => {
        toast.success(product ? 'Product updated' : 'Product created')
        navigate('/admin/products')
      },
    })
  }

  async function uploadFiles(event) {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    if (images.fields.length + files.length > 5) {
      toast.error('A product can have at most five images')
      return
    }
    try {
      const uploaded = await adminApi.uploadImages(files)
      uploaded.forEach((image, index) => images.append({
        url: image.url,
        publicId: image.publicId,
        alt: files[index]?.name || '',
        isPrimary: images.fields.length === 0 && index === 0,
        sortOrder: images.fields.length + index,
      }))
      toast.success('Images uploaded')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Image upload failed')
    }
  }

  async function removeImage(index) {
    const image = getValues(`images.${index}`)
    const wasSaved = product?.images?.some((saved) => saved.publicId === image?.publicId)
    images.remove(index)
    if (image?.publicId && !wasSaved) {
      try {
        await adminApi.deleteProductImage(image.publicId)
      } catch (error) {
        toast.error(error.response?.data?.message || 'Unable to remove uploaded image')
      }
    }
  }

  const inputClass = 'w-full rounded-lg border border-slate-300 px-3 py-2'
  const activeCategories = categories.filter((category) => category.status === 'active')

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-5">
      <section className="grid gap-4 rounded-xl border bg-white p-5 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-medium">Product name
          <input {...register('name')} className={inputClass} />
          {errors.name && <span className="block text-red-700">{errors.name.message}</span>}
        </label>
        <label className="space-y-1 text-sm font-medium">Slug
          <input {...register('slug')} className={inputClass} />
          {errors.slug && <span className="block text-red-700">{errors.slug.message}</span>}
        </label>
        <label className="space-y-1 text-sm font-medium">Category
          <select {...register('category')} disabled={categoriesLoading || categoriesError} className={inputClass}>
            <option value="">Select an active category</option>
            {activeCategories.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}
          </select>
          {categoriesLoading && <span className="block text-slate-500">Loading categories…</span>}
          {categoriesError && <span className="block text-red-700">Unable to load categories. Refresh and try again.</span>}
          {errors.category && <span className="block text-red-700">{errors.category.message}</span>}
        </label>
        <label className="space-y-1 text-sm font-medium">Brand
          <input {...register('brand')} className={inputClass} />
        </label>
        <label className="space-y-1 text-sm font-medium sm:col-span-2">Description
          <textarea {...register('description')} rows={4} className={inputClass} />
          {errors.description && <span className="block text-red-700">{errors.description.message}</span>}
        </label>
        <label className="space-y-1 text-sm font-medium sm:col-span-2">Short description
          <textarea {...register('shortDescription')} rows={2} className={inputClass} />
        </label>
        <label className="space-y-1 text-sm font-medium">Status
          <select {...register('status')} className={inputClass}>
            <option value="draft">Draft</option><option value="active">Published</option><option value="archived">Archived</option>
          </select>
        </label>
        <label className="flex items-center gap-2 self-end py-2 text-sm font-medium">
          <input type="checkbox" {...register('isFeatured')} /> Featured product
        </label>
      </section>

      <section className="space-y-4 rounded-xl border bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-semibold">Images</h2><p className="text-sm text-slate-500">JPEG, PNG or WebP · up to five images · 5 MB each</p></div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium">
            <Upload size={16} /> Upload images
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={uploadFiles} className="sr-only" aria-label="Upload product images" />
          </label>
        </div>
        {errors.images && <p className="text-sm text-red-700">{errors.images.message}</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {images.fields.map((image, index) => (
            <div key={image.id} className="overflow-hidden rounded-lg border">
              <img src={image.url} alt={image.alt || ''} className="h-28 w-full object-cover" />
              <div className="space-y-2 p-2">
                <input {...register(`images.${index}.alt`)} aria-label={`Image ${index + 1} alt text`} placeholder="Alt text" className="w-full rounded border px-2 py-1 text-xs" />
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" {...register(`images.${index}.isPrimary`)} /> Primary</label>
                <button type="button" onClick={() => removeImage(index)} className="inline-flex items-center gap-1 text-xs text-red-700"><Trash2 size={14} /> Remove</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4 rounded-xl border bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Variants</h2>
            <p className="text-sm text-slate-500">
              {product ? 'Existing stock is read-only here. Use Inventory to adjust stock.' : 'New products start with the entered stock; later changes belong in Inventory.'}
            </p>
          </div>
          <button type="button" onClick={() => variants.append({ sku: '', price: 1, compareAtPrice: '', stockOnHand: 0, reservedQty: 0, lowStockThreshold: 5, isActive: true, attributes: [] })} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium">
            <Plus size={16} /> Add variant
          </button>
        </div>
        {errors.variants?.message && <p className="text-sm text-red-700">{errors.variants.message}</p>}
        {variants.fields.map((field, index) => (
          <article key={field.id} className="grid gap-3 rounded-lg border border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <input type="hidden" {...register(`variants.${index}._id`)} />
            <label className="space-y-1 text-sm">SKU<input {...register(`variants.${index}.sku`)} className={inputClass} />{errors.variants?.[index]?.sku && <span className="text-red-700">{errors.variants[index].sku.message}</span>}</label>
            <label className="space-y-1 text-sm">Price (BDT)<input type="number" min="1" step="1" {...register(`variants.${index}.price`, { valueAsNumber: true })} className={inputClass} /></label>
            <label className="space-y-1 text-sm">Compare at (BDT)<input type="number" min="1" step="1" {...register(`variants.${index}.compareAtPrice`)} className={inputClass} /></label>
            <label className="space-y-1 text-sm">Low stock threshold<input type="number" min="0" step="1" {...register(`variants.${index}.lowStockThreshold`, { valueAsNumber: true })} className={inputClass} /></label>
            {!product && <label className="space-y-1 text-sm">Starting stock<input type="number" min="0" step="1" {...register(`variants.${index}.stockOnHand`, { valueAsNumber: true })} className={inputClass} /></label>}
            {product && <label className="space-y-1 text-sm">Current stock<input readOnly type="number" {...register(`variants.${index}.stockOnHand`, { valueAsNumber: true })} className={`${inputClass} bg-slate-100`} /></label>}
            <label className="flex items-center gap-2 self-end py-2 text-sm"><input type="checkbox" {...register(`variants.${index}.isActive`)} /> Active</label>
            <button type="button" onClick={() => variants.remove(index)} disabled={variants.fields.length <= 1} className="inline-flex items-center gap-2 self-end rounded border px-3 py-2 text-sm text-red-700 disabled:opacity-50"><Trash2 size={16} /> Remove variant</button>
            <VariantAttributes control={control} register={register} variantIndex={index} errors={errors.variants?.[index]?.attributes} />
          </article>
        ))}
      </section>

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={mutation.isPending} className="rounded-lg bg-emerald-800 px-5 py-3 font-medium text-white disabled:opacity-60">
          {mutation.isPending ? 'Saving…' : product ? 'Save product' : 'Create product'}
        </button>
        <Link to="/admin/products" className="rounded-lg border bg-white px-5 py-3 font-medium">Cancel</Link>
      </div>
    </form>
  )
}
