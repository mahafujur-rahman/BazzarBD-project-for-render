import { Link } from 'react-router-dom'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Eye, EyeOff, KeyRound, LockKeyhole, ShieldCheck } from 'lucide-react'
import AccountPageShell from '../components/AccountPageShell.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { changePassword } from '../services/authService.js'

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z
      .string()
      .min(8, 'Use at least 8 characters')
      .regex(/[a-z]/, 'Add a lowercase letter')
      .regex(/[A-Z]/, 'Add an uppercase letter')
      .regex(/[0-9]/, 'Add a number'),
    confirmPassword: z.string().min(1, 'Rewrite your new password'),
  })
  .refine(({ newPassword, confirmPassword }) => newPassword === confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export default function PrivacySecurity() {
  const { user, loading } = useAuth()
  const [visibleFields, setVisibleFields] = useState({
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
  })
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  })

  if (loading) return <p className="p-8" role="status">Loading account...</p>
  if (!user) {
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <p>Login to manage your privacy and security settings.</p>
        <Link to="/login" className="mt-4 inline-block font-bold text-emerald-700">Login</Link>
      </div>
    )
  }

  async function onSubmit(payload) {
    const passwords = { ...payload }
    delete passwords.confirmPassword
    try {
      await changePassword(passwords)
      reset()
      setValue('currentPassword', '')
      setValue('newPassword', '')
      setValue('confirmPassword', '')
      toast.success('Your password has been changed')
    } catch (error) {
      toast.error(error.response?.data?.message || 'Password change failed')
    }
  }

  return (
    <AccountPageShell
      eyebrow="Account settings"
      title="Privacy & security"
      description="Manage your password and keep your BazaarBD account protected."
      icon={ShieldCheck}
    >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,0.8fr)]">
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-start gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
                <KeyRound size={22} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-xl font-extrabold text-slate-950">Change password</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  Choose a strong password you do not use on other websites.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-5">
              {[
                ['currentPassword', 'Current password', 'current-password'],
                ['newPassword', 'New password', 'new-password'],
                ['confirmPassword', 'Rewrite new password', 'new-password'],
              ].map(([name, label, autoComplete]) => (
                <label key={name} className="block text-sm font-bold text-slate-700">
                  {label}
                  <span className="relative mt-2 block">
                    <input
                      {...register(name)}
                      type={visibleFields[name] ? 'text' : 'password'}
                      autoComplete={
                        name === 'currentPassword'
                          ? 'off'
                          : autoComplete
                      }
                      aria-label={label}
                      aria-invalid={Boolean(errors[name])}
                      aria-describedby={errors[name] ? `${name}-error` : undefined}
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 pr-12 text-sm font-normal text-slate-950 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                    />
                    <button
                      type="button"
                      aria-label={
                        visibleFields[name]
                          ? `Hide ${label.toLowerCase()}`
                          : `Show ${label.toLowerCase()}`
                      }
                      aria-pressed={visibleFields[name]}
                      onClick={() =>
                        setVisibleFields((current) => ({
                          ...current,
                          [name]: !current[name],
                        }))
                      }
                      className="absolute inset-y-0 right-0 grid w-12 place-items-center text-slate-400 transition hover:text-slate-700"
                    >
                      {visibleFields[name]
                        ? <EyeOff size={18} aria-hidden="true" />
                        : <Eye size={18} aria-hidden="true" />}
                    </button>
                  </span>
                  {errors[name] && (
                    <span id={`${name}-error`} role="alert" className="mt-1 block text-xs font-medium text-red-600">
                      {errors[name].message}
                    </span>
                  )}
                </label>
              ))}

              <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-600">
                Use at least 8 characters, including an uppercase letter, a lowercase letter, and a number.
              </p>
              <div className="flex flex-col gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <Link
                  to="/forgot-password"
                  className="text-sm font-bold text-emerald-700 underline decoration-emerald-200 underline-offset-4 hover:text-emerald-900"
                >
                  Forgot your current password?
                </Link>
                <button
                  disabled={isSubmitting}
                  className="h-11 rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? 'Updating password...' : 'Update password'}
                </button>
              </div>
            </form>
          </section>

          <aside className="h-fit rounded-3xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white p-6 sm:p-7">
            <span className="grid size-12 place-items-center rounded-2xl bg-white text-emerald-700 shadow-sm">
              <ShieldCheck size={23} aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-lg font-extrabold text-slate-950">Your account security</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Your password is stored securely. Never share it with anyone, including BazaarBD support.
            </p>
            <div className="mt-5 flex items-start gap-3 rounded-2xl border border-emerald-100 bg-white p-4">
              <LockKeyhole className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <p className="text-xs leading-5 text-slate-600">
                If you do not know your current password, use the forgot-password link to start account recovery.
              </p>
            </div>
          </aside>
        </div>
    </AccountPageShell>
  )
}
