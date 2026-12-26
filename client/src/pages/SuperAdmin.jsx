import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Ban,
  CheckCircle2,
  Edit3,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import AdminPageHeader from '../components/AdminPageHeader.jsx'
import AdminTable from '../components/AdminTable.jsx'
import {
  getSuperAdminToken,
  setSuperAdminToken,
  superAdminService,
} from '../services/superAdminService.js'

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  password: '',
}

function errorMessage(error) {
  return error.response?.data?.message || 'The request could not be completed'
}

function Modal({ title, description, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-950">{title}</h2>
            {description && (
              <p className="mt-1 text-sm text-slate-500">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function AdminForm({ admin, onClose, onSaved }) {
  const [form, setForm] = useState(
    admin
      ? {
          name: admin.name,
          email: admin.email,
          phone: admin.phone,
          password: '',
        }
      : emptyForm,
  )
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
      }
      if (form.password) payload.password = form.password
      if (admin) {
        await superAdminService.updateAdmin(admin._id, payload)
        toast.success('Admin updated')
      } else {
        payload.password = form.password
        await superAdminService.createAdmin(payload)
        toast.success('Admin created')
      }
      onSaved()
      onClose()
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      title={admin ? 'Update admin' : 'Create admin'}
      description={
        admin
          ? 'Leave the password blank to keep the current password.'
          : 'Create a new account with regular admin access.'
      }
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-4 p-5">
        {[
          ['name', 'Name', 'text'],
          ['email', 'Email', 'email'],
          ['phone', 'Phone', 'tel'],
        ].map(([field, label, type]) => (
          <label key={field} className="block text-sm font-semibold text-slate-700">
            {label}
            <input
              required
              type={type}
              value={form[field]}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  [field]: event.target.value,
                }))
              }
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-slate-950 outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
        ))}
        <label className="block text-sm font-semibold text-slate-700">
          Password
          <input
            required={!admin}
            type="password"
            value={form.password}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                password: event.target.value,
              }))
            }
            placeholder={admin ? 'Optional - leave blank to keep current' : ''}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-slate-950 outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
          />
        </label>
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            disabled={saving}
            className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? 'Saving...' : admin ? 'Update admin' : 'Create admin'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function ConfirmModal({ action, admin, onClose, onConfirmed }) {
  const [saving, setSaving] = useState(false)
  const isDelete = action === 'delete'
  const isBlock = action === 'blocked'
  const title = isDelete
    ? 'Delete admin?'
    : isBlock
      ? 'Block admin?'
      : 'Unblock admin?'
  const description = isDelete
    ? 'This permanently removes the admin account and revokes its login sessions.'
    : isBlock
      ? 'The admin will be signed out and cannot access protected admin routes.'
      : 'The admin will be allowed to sign in and access protected admin routes.'

  async function confirm() {
    setSaving(true)
    try {
      if (isDelete) await superAdminService.deleteAdmin(admin._id)
      else await superAdminService.updateStatus(admin._id, action)
      toast.success(
        isDelete
          ? 'Admin deleted'
          : isBlock
            ? 'Admin blocked'
            : 'Admin unblocked',
      )
      onConfirmed()
      onClose()
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={title} description={description} onClose={onClose}>
      <div className="flex justify-end gap-3 p-5">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={confirm}
          className={`rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${
            isDelete || isBlock ? 'bg-red-600' : 'bg-emerald-700'
          }`}
        >
          {saving ? 'Saving...' : title.replace('?', '')}
        </button>
      </div>
    </Modal>
  )
}

function Login({ onAuthenticated }) {
  const [form, setForm] = useState({ loginCode: '', password: '' })
  const [loading, setLoading] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setLoading(true)
    try {
      await superAdminService.login(form)
      onAuthenticated()
      toast.success('Super Admin login successful')
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="grid min-h-screen lg:grid-cols-[1fr_0.85fr]">
        <section className="hidden items-center justify-center border-r border-white/10 p-12 lg:flex">
          <div className="max-w-xl">
            <div className="mb-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500 text-slate-950">
              <ShieldCheck size={30} />
            </div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-400">
              Restricted access
            </p>
            <h1 className="mt-4 text-5xl font-bold tracking-tight">
              Super Admin Control
            </h1>
            <p className="mt-5 text-lg leading-8 text-slate-400">
              Manage regular administrator accounts and access status from a dedicated,
              isolated dashboard.
            </p>
          </div>
        </section>
        <section className="flex items-center justify-center p-6 sm:p-10">
          <form
            onSubmit={submit}
            className="w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.04] p-6 sm:p-8"
          >
            <div className="mb-8">
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 lg:hidden">
                <ShieldCheck size={26} />
              </div>
              <h2 className="text-2xl font-bold">Super Admin login</h2>
              <p className="mt-2 text-sm text-slate-400">
                Enter your dedicated login code and password.
              </p>
            </div>
            <label className="block text-sm font-semibold text-slate-300">
              Login code
              <input
                required
                inputMode="numeric"
                value={form.loginCode}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    loginCode: event.target.value,
                  }))
                }
                className="mt-2 w-full rounded-xl border border-white/15 bg-slate-900 px-4 py-3 text-white outline-none focus:border-emerald-400"
              />
            </label>
            <label className="mt-5 block text-sm font-semibold text-slate-300">
              Password
              <input
                required
                type="password"
                value={form.password}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    password: event.target.value,
                  }))
                }
                className="mt-2 w-full rounded-xl border border-white/15 bg-slate-900 px-4 py-3 text-white outline-none focus:border-emerald-400"
              />
            </label>
            <button
              disabled={loading}
              className="mt-7 w-full rounded-xl bg-emerald-500 px-4 py-3 font-bold text-slate-950 disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        </section>
      </div>
    </main>
  )
}

export default function SuperAdmin() {
  const [authenticated, setAuthenticated] = useState(Boolean(getSuperAdminToken()))
  const [loading, setLoading] = useState(Boolean(getSuperAdminToken()))
  const [admins, setAdmins] = useState([])
  const [counts, setCounts] = useState({ total: 0, active: 0, blocked: 0 })
  const [formAdmin, setFormAdmin] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [confirm, setConfirm] = useState(null)

  const loadAdmins = useCallback(async () => {
    setLoading(true)
    try {
      const result = await superAdminService.admins()
      setAdmins(result.admins)
      setCounts(result.counts)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [])

  const authenticate = useCallback(async () => {
    try {
      await superAdminService.me()
      setAuthenticated(true)
      await loadAdmins()
    } catch {
      setAuthenticated(false)
      setSuperAdminToken(null)
      setLoading(false)
    }
  }, [loadAdmins])

  useEffect(() => {
    if (getSuperAdminToken()) authenticate()
    else setLoading(false)
    const expired = () => {
      setAuthenticated(false)
      setAdmins([])
      setCounts({ total: 0, active: 0, blocked: 0 })
    }
    window.addEventListener('super-admin:expired', expired)
    return () => window.removeEventListener('super-admin:expired', expired)
  }, [authenticate])

  const columns = useMemo(
    () => [
      {
        key: 'name',
        label: 'Admin',
        render: (admin) => (
          <div>
            <p className="font-semibold text-slate-950">{admin.name}</p>
            <p className="mt-0.5 text-xs text-slate-500">{admin.email}</p>
          </div>
        ),
      },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      {
        key: 'status',
        label: 'Status',
        render: (admin) => (
          <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${
              admin.status === 'active'
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-red-100 text-red-700'
            }`}
          >
            {admin.status}
          </span>
        ),
      },
      {
        key: 'createdAt',
        label: 'Created date',
        render: (admin) =>
          admin.createdAt
            ? new Intl.DateTimeFormat('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              }).format(new Date(admin.createdAt))
            : '—',
      },
      {
        key: 'actions',
        label: 'Actions',
        render: (admin) => (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setFormAdmin(admin)
                setFormOpen(true)
              }}
              className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50"
              aria-label={`Update ${admin.name}`}
            >
              <Edit3 size={16} />
            </button>
            <button
              type="button"
              onClick={() =>
                setConfirm({
                  action: admin.status === 'active' ? 'blocked' : 'active',
                  admin,
                })
              }
              className={`rounded-lg border p-2 ${
                admin.status === 'active'
                  ? 'border-amber-300 text-amber-700'
                  : 'border-emerald-300 text-emerald-700'
              }`}
              aria-label={admin.status === 'active' ? 'Block admin' : 'Unblock admin'}
            >
              {admin.status === 'active' ? <Ban size={16} /> : <CheckCircle2 size={16} />}
            </button>
            <button
              type="button"
              onClick={() => setConfirm({ action: 'delete', admin })}
              className="rounded-lg border border-red-300 p-2 text-red-600"
              aria-label={`Delete ${admin.name}`}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ),
      },
    ],
    [],
  )

  if (!authenticated) {
    return <Login onAuthenticated={authenticate} />
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        <AdminPageHeader
          eyebrow="Restricted dashboard"
          title="Super Admin"
          description="Create, update, block, unblock, and delete regular administrator accounts."
          action={
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setFormAdmin(null)
                  setFormOpen(true)
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white"
              >
                <Plus size={17} />
                Create admin
              </button>
              <button
                type="button"
                onClick={() => {
                  setSuperAdminToken(null)
                  setAuthenticated(false)
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700"
              >
                <LogOut size={17} />
                Logout
              </button>
            </div>
          }
        />

        <section className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            ['Total admins', counts.total, Users, 'text-emerald-700'],
            ['Active admins', counts.active, CheckCircle2, 'text-emerald-700'],
            ['Blocked admins', counts.blocked, Ban, 'text-red-600'],
          ].map(([label, count, Icon, color]) => (
            <div
              key={label}
              className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_36px_rgba(15,23,42,0.05)]"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-500">{label}</p>
                <Icon size={20} className={color} />
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-950">{count}</p>
            </div>
          ))}
        </section>

        <section className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-950">Administrator accounts</h2>
            <button
              type="button"
              onClick={loadAdmins}
              className="text-sm font-semibold text-emerald-700"
            >
              Refresh
            </button>
          </div>
          {loading ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-slate-500">
              Loading administrators...
            </div>
          ) : (
            <AdminTable
              columns={columns}
              rows={admins}
              emptyMessage="No administrator accounts yet."
            />
          )}
        </section>
      </div>

      {formOpen && (
        <AdminForm
          admin={formAdmin}
          onClose={() => setFormOpen(false)}
          onSaved={loadAdmins}
        />
      )}
      {confirm && (
        <ConfirmModal
          action={confirm.action}
          admin={confirm.admin}
          onClose={() => setConfirm(null)}
          onConfirmed={loadAdmins}
        />
      )}
    </main>
  )
}
