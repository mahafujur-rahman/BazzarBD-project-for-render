import AdminProductForm from '../components/AdminProductForm.jsx'

export default function ProductCreate() {
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div><h1 className="text-2xl font-bold">Create product</h1><p className="text-sm text-slate-600">Add product details, variants, and images.</p></div>
      <AdminProductForm />
    </div>
  )
}
