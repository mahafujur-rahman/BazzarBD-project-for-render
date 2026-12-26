import { useParams } from 'react-router-dom'
import { useAdminProduct } from '../hooks/useAdmin.js'
import AdminProductForm from '../components/AdminProductForm.jsx'

export default function ProductEdit() {
  const { id } = useParams()
  const { data: product, isLoading, isError, refetch } = useAdminProduct(id)
  if (isLoading) return <p role="status" className="p-4">Loading product…</p>
  if (isError || !product) return <div role="alert" className="p-4 text-red-700">Unable to load product. <button onClick={() => refetch()} className="underline">Try again</button></div>
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div><h1 className="text-2xl font-bold">Edit product</h1><p className="text-sm text-slate-600">{product.name}</p></div>
      <AdminProductForm product={product} />
    </div>
  )
}
