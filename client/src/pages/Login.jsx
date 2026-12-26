import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z as zod } from 'zod'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { authNotifications } from '../utils/authNotifications.js'
import {
  ArrowRight,
  KeyRound,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound,
} from 'lucide-react'

const schema = zod.object({
  identifier: zod.string().min(3, 'Email or phone is required'),
  password: zod.string().min(8),
})

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [showPassword, setShowPassword] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
  })

  async function onSubmit(values) {
    try {
      const user = await login(values)
      authNotifications.success(
        'Welcome back!',
        'You have signed in successfully.',
      )
      const requestedPath = location.state?.from
      const safeRequestedPath =
        typeof requestedPath?.pathname === 'string' &&
        requestedPath.pathname.startsWith('/') &&
        !requestedPath.pathname.startsWith('//') &&
        !requestedPath.pathname.includes('\\')
          ? `${requestedPath.pathname}${requestedPath.search || ''}${requestedPath.hash || ''}`
          : null
      navigate(safeRequestedPath || (user.role === 'admin' ? '/admin' : '/'))
    } catch (error) {
      if (error.response?.data?.code === 'EMAIL_NOT_VERIFIED') {
        navigate('/verify-email', {
          state: {
            email: values.identifier.includes('@') ? values.identifier : '',
          },
        })
        return
      }
      authNotifications.error(
        'Unable to sign in',
        error.response?.data?.message ||
          'Check your email or mobile number and password, then try again.',
      )
    }
  }

  function onInvalid(errors) {
    authNotifications.validation(errors)
  }

  return (
    <div className="relative min-h-[620px] overflow-hidden bg-slate-50 px-4 py-10 sm:py-14">
      <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_20%_20%,_rgba(16,185,129,0.15),_transparent_35%),radial-gradient(circle_at_80%_10%,_rgba(14,165,233,0.10),_transparent_30%)]" />
      <div className="relative mx-auto grid max-w-4xl overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-[0_30px_90px_rgba(15,23,42,0.10)] lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="relative hidden overflow-hidden bg-slate-950 p-8 text-white lg:flex lg:flex-col lg:justify-between">
          <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-emerald-400/10 blur-3xl" />
          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              Secure account access
            </div>
            <h1 className="mt-6 text-3xl font-bold leading-tight">Welcome back to BazaarBD.</h1>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              Sign in to manage orders, addresses, wishlists, reviews and account settings.
            </p>
          </div>
          <div className="relative grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/8 bg-white/5 p-4">
              <UserRound className="h-5 w-5 text-emerald-400" />
              <p className="mt-3 text-xs text-slate-400">Account</p>
              <p className="mt-1 text-sm font-bold">Personal access</p>
            </div>
            <div className="rounded-2xl border border-white/8 bg-white/5 p-4">
              <LockKeyhole className="h-5 w-5 text-sky-400" />
              <p className="mt-3 text-xs text-slate-400">Security</p>
              <p className="mt-1 text-sm font-bold">Protected session</p>
            </div>
          </div>
        </aside>

        <div className="p-5 sm:p-8 lg:p-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-700">Account access</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Sign in</h1>
            <p className="mt-2 text-sm text-slate-500">Use your email address or Bangladesh mobile number.</p>
          </div>
          <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="mt-6 space-y-5">
            <label className="block">
              <span className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800">
                <Mail className="h-4 w-4 text-slate-400" />
                Email or Bangladesh mobile
              </span>
              <input
                {...register('identifier')}
                autoComplete="username"
                placeholder="you@example.com"
                aria-invalid={Boolean(errors.identifier)}
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
              />
              {errors.identifier && (
                <span className="mt-1.5 block text-xs font-medium text-red-600">{errors.identifier.message}</span>
              )}
            </label>
            <label className="block">
              <span className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800">
                <KeyRound className="h-4 w-4 text-slate-400" />
                Password
              </span>
              <input
                {...register('password')}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                aria-invalid={Boolean(errors.password)}
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
              />
              {errors.password && (
                <span className="mt-1.5 block text-xs font-medium text-red-600">{errors.password.message}</span>
              )}
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(event) => setShowPassword(event.target.checked)}
                aria-label="Show password"
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-500"
              />
              Show password
            </label>
            <div className="flex justify-end">
              <Link to="/forgot-password" className="text-sm font-bold text-emerald-700 hover:text-emerald-800">
                Forgot password?
              </Link>
            </div>
            <button
              disabled={isSubmitting}
              className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white shadow-lg shadow-emerald-700/20 transition hover:-translate-y-0.5 hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Signing in...' : 'Sign in'}
              {!isSubmitting && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />}
            </button>
          </form>
          <p className="mt-5 text-center text-sm text-slate-500">
            New to BazaarBD?{' '}
            <Link to="/register" className="font-bold text-emerald-700 hover:text-emerald-800">Create an account</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
