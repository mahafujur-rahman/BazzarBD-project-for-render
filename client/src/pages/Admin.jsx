import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z as zod } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { toast } from 'sonner'
import { api } from '../api.js'

const categorySchema = zod.object({
  name: zod.string().min(2),
  slug: zod.string().min(2),
})

const productSchema = zod.object({
  name: zod.string().min(2),
  slug: zod.string().min(2),
  description: zod.string().min(5),
  category: zod.string().min(8),
  variants: zod.string().min(2),
  images: zod.string().optional(),
})

export default function Admin() {
  const queryClient = useQueryClient()
  const dashboard = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () =>
      api.get('/admin/dashboard').then(({ data }) => data.data),
  })
  const orders = useQuery({
    queryKey: ['admin-orders'],
    queryFn: () => api.get('/admin/orders').then(({ data }) => data.data),
  })
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () =>
      api.get('/categories').then(({ data }) => data.data),
  })

  const categoryForm = useForm({
    resolver: zodResolver(categorySchema),
  })
  const productForm = useForm({
    resolver: zodResolver(productSchema),
  })

  const categoryMutation = useMutation({
    mutationFn: (payload) => api.post('/admin/categories', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] })
      categoryForm.reset()
      toast.success('Category created')
    },
  })
  const productMutation = useMutation({
    mutationFn: (payload) => api.post('/admin/products', payload),
    onSuccess: () => {
      productForm.reset()
      toast.success('Product created')
    },
  })
  const statusMutation = useMutation({
    mutationFn: ({ id, status }) =>
      api.patch(`/admin/orders/${id}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      toast.success('Order status updated')
    },
  })

  function submitProduct(values) {
    try {
      const variants = JSON.parse(values.variants)
      const images = values.images ? JSON.parse(values.images) : []
      productMutation.mutate({ ...values, variants, images })
    } catch {
      toast.error('Variants and images must be valid JSON')
    }
  }

  const chartData = dashboard.data
    ? [
        { name: 'Customers', value: dashboard.data.users },
        { name: 'Products', value: dashboard.data.products },
        { name: 'Orders', value: dashboard.data.orders },
      ]
    : []

  return (
    <div>
      <h1 className="text-3xl font-bold">Admin dashboard</h1>
      <div className="mt-6 h-72 rounded-xl border bg-white p-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="value" fill="#047857" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <form
          onSubmit={categoryForm.handleSubmit((values) =>
            categoryMutation.mutate(values),
          )}
          className="space-y-3 rounded-xl border bg-white p-5"
        >
          <h2 className="text-xl font-semibold">Create category</h2>
          <input
            {...categoryForm.register('name')}
            placeholder="Name"
            className="w-full rounded border px-3 py-2"
          />
          <input
            {...categoryForm.register('slug')}
            placeholder="Slug"
            className="w-full rounded border px-3 py-2"
          />
          <button className="rounded bg-emerald-700 px-4 py-2 text-white">
            Create
          </button>
        </form>

        <form
          onSubmit={productForm.handleSubmit(submitProduct)}
          className="space-y-3 rounded-xl border bg-white p-5"
        >
          <h2 className="text-xl font-semibold">Create product</h2>
          {['name', 'slug', 'description'].map((field) => (
            <input
              key={field}
              {...productForm.register(field)}
              placeholder={field}
              className="w-full rounded border px-3 py-2"
            />
          ))}
          <select
            {...productForm.register('category')}
            className="w-full rounded border px-3 py-2"
          >
            <option value="">Select category</option>
            {categories.data?.map((category) => (
              <option key={category._id} value={category._id}>
                {category.name}
              </option>
            ))}
          </select>
          <textarea
            {...productForm.register('variants')}
            placeholder='Variants JSON: [{"name":"Default","sku":"SKU","price":100,"stockOnHand":10,"reservedQty":0}]'
            className="h-28 w-full rounded border px-3 py-2"
          />
          <textarea
            {...productForm.register('images')}
            placeholder='Images JSON: [{"url":"https://...","publicId":"..."}]'
            className="h-20 w-full rounded border px-3 py-2"
          />
          <button className="rounded bg-emerald-700 px-4 py-2 text-white">
            Create
          </button>
        </form>
      </div>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">Recent orders</h2>
        <div className="mt-4 space-y-3">
          {orders.data?.map((order) => (
            <div
              key={order._id}
              className="flex items-center justify-between rounded-xl border bg-white p-4"
            >
              <div>
                <p className="font-semibold">{order.orderNumber}</p>
                <p className="text-sm text-slate-500">
                  ৳{order.total} • {order.paymentStatus}
                </p>
              </div>
              <select
                value={order.orderStatus}
                onChange={(event) =>
                  statusMutation.mutate({
                    id: order._id,
                    status: event.target.value,
                  })
                }
                className="rounded border px-3 py-2"
              >
                {[
                  'pending',
                  'confirmed',
                  'processing',
                  'shipped',
                  'delivered',
                  'cancelled',
                ].map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
