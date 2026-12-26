import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z as zod } from 'zod'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { authNotifications } from '../utils/authNotifications.js'

const schema = zod
  .object({
    name: zod
      .string()
      .trim()
      .min(1, 'Name is required')
      .min(2, 'Enter at least 2 characters'),
    email: zod
      .string()
      .trim()
      .min(1, 'Email is required')
      .email('Enter a valid email address'),
    phone: zod
      .string()
      .trim()
      .min(1, 'Phone number is required')
      .refine(
        (value) => /^(?:01[3-9]\d{8}|\+8801[3-9]\d{8})$/.test(value),
        'Enter a valid Bangladesh mobile number',
      ),
    password: zod
      .string()
      .min(8)
      .regex(/[a-z]/)
      .regex(/[A-Z]/)
      .regex(/[0-9]/),
    confirmPassword: zod.string().min(1, 'Please re-enter your password'),
  })
  .refine(
    ({ password, confirmPassword }) =>
      !confirmPassword || password === confirmPassword,
    {
      message: 'Passwords do not match',
      path: ['confirmPassword'],
    },
  )

export default function Register() {
  const { register: registerAccount } = useAuth()
  const navigate = useNavigate()
  const [showPasswords, setShowPasswords] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
  })

  async function onSubmit(values) {
    try {
      const result = await registerAccount({
        name: values.name,
        email: values.email,
        phone: values.phone,
        password: values.password,
      })
      navigate('/verify-email', {
        state: {
          email: values.email,
          verificationEmailSent: result.verificationEmailSent,
          resendAfterSeconds: result.resendAfterSeconds,
        },
      })
    } catch (error) {
      authNotifications.error(
        'Unable to create account',
        error.response?.data?.message ||
          'Please review your details and try again.',
      )
    }
  }

  function onInvalid(errors) {
    authNotifications.validation(errors)
  }

  return (
    <div className="relative min-h-[680px] overflow-hidden bg-slate-50 px-4 py-10 sm:py-14">
      <div className="absolute inset-x-0 top-0 h-80 bg-[radial-gradient(circle_at_15%_20%,_rgba(16,185,129,0.16),_transparent_32%),radial-gradient(circle_at_85%_10%,_rgba(14,165,233,0.10),_transparent_28%)]" />
      <div className="relative mx-auto grid max-w-5xl overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-[0_30px_90px_rgba(15,23,42,0.10)] lg:grid-cols-[0.85fr_1.15fr]">
        <aside className="hidden bg-slate-950 p-8 text-white lg:flex lg:flex-col lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              Secure BazaarBD account
            </div>
            <h2 className="mt-6 text-3xl font-bold leading-tight">
              Your next order starts here.
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              Create an account to track orders, save delivery addresses, manage your wishlist, and shop faster.
            </p>
          </div>
          <div className="space-y-3">
            {['Fast, protected checkout', 'Order and delivery tracking', 'Saved addresses and wishlist'].map((item) => (
              <div key={item} className="flex items-center gap-3 rounded-2xl border border-white/8 bg-white/5 px-4 py-3 text-sm text-slate-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                {item}
              </div>
            ))}
          </div>
        </aside>

        <div className="p-5 sm:p-8 lg:p-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-700">Join BazaarBD</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Create your account</h1>
            <p className="mt-2 text-sm text-slate-500">We will email you a 6-digit code. Verify it before signing in.</p>
          </div>
          <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="mt-6 space-y-4">
            {[
              ['name', 'Full name', 'text', 'e.g. Ayesha Rahman', UserRound, 'name'],
              ['email', 'Email address', 'email', 'you@example.com', Mail, 'email'],
              ['phone', 'Bangladesh mobile', 'tel', '01XXXXXXXXX', Phone, 'tel'],
            ].map(([name, label, type, placeholder, Icon, autoComplete]) => (
              <label key={name} className="block">
                <span className="mb-2 flex items-center justify-between text-sm font-bold text-slate-800">
                  <span className="flex items-center gap-2"><Icon className="h-4 w-4 text-slate-400" />{label}</span>
                </span>
                <input
                  {...register(name)}
                  type={type}
                  autoComplete={autoComplete}
                  placeholder={placeholder}
                  aria-label={label}
                  aria-invalid={Boolean(errors[name])}
                  aria-describedby={errors[name] ? `${name}-error` : undefined}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                />
                {errors[name] && (
                  <span id={`${name}-error`} role="alert" className="mt-1.5 block text-xs font-medium text-red-600">
                    {errors[name].message}
                  </span>
                )}
              </label>
            ))}
            <label className="block">
              <span className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800">
                <KeyRound className="h-4 w-4 text-slate-400" />
                Password
              </span>
              <input
                {...register('password')}
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                aria-label="Password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'password-error' : undefined}
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
              />
              {errors.password && (
                <span id="password-error" role="alert" className="mt-1.5 block text-xs font-medium text-red-600">
                  {errors.password.message}
                </span>
              )}
            </label>
            <label className="block">
              <span className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800">
                <KeyRound className="h-4 w-4 text-slate-400" />
                Re-enter your password
              </span>
              <input
                {...register('confirmPassword')}
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Enter your password again"
                aria-label="Re-enter your password"
                aria-invalid={Boolean(errors.confirmPassword)}
                aria-describedby={
                  errors.confirmPassword ? 'confirm-password-error' : undefined
                }
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
              />
              {errors.confirmPassword && (
                <span id="confirm-password-error" role="alert" className="mt-1.5 block text-xs font-medium text-red-600">
                  {errors.confirmPassword.message}
                </span>
              )}
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={showPasswords}
                onChange={(event) => setShowPasswords(event.target.checked)}
                aria-label="Show passwords"
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-500"
              />
              Show passwords
            </label>
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-xs leading-5 text-emerald-800">
              <LockKeyhole className="mr-2 inline h-4 w-4" />
              Use 8+ characters with uppercase, lowercase and a number.
            </div>
            <button
              disabled={isSubmitting}
              className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white shadow-lg shadow-emerald-700/20 transition hover:-translate-y-0.5 hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Creating account...' : 'Create account'}
              {!isSubmitting && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />}
            </button>
          </form>
          <p className="mt-5 text-center text-sm text-slate-500">
            Already have an account?{' '}
            <a href="/login" className="font-bold text-emerald-700 hover:text-emerald-800">Sign in</a>
          </p>
        </div>
      </div>
    </div>
  )
}
