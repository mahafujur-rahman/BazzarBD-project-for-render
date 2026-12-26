import { useQuery } from '@tanstack/react-query'
import { api } from '../api.js'

export default function Orders() {
  const { data, isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: () => api.get('/orders/my').then(({ data }) => data.data),
  })

  if (isLoading) return <p>Loading orders...</p>

  return (
    <div>
      <h1 className="text-3xl font-bold">My orders</h1>
      <div className="mt-6 space-y-4">
        {data?.map((order) => (
          <article key={order._id} className="rounded-xl border bg-white p-5">
            <div className="flex justify-between">
              <div>
                <p className="font-semibold">{order.orderNumber}</p>
                <p className="text-sm text-slate-500">
                  {order.orderStatus} • {order.paymentStatus}
                </p>
              </div>
              <p className="font-semibold">৳{order.total}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
