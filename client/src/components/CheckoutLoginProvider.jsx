import {
  useCallback,
  useEffect,
  useState,
} from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, KeyRound, Mail, ShieldCheck, X } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { toast } from 'sonner'
import { useAuth } from '../context/AuthContext.jsx'
import { CheckoutLoginContext } from '../context/CheckoutLoginContext.jsx'

const CHECKOUT_DESTINATION = '/checkout'

const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your email or mobile number'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})

export default function CheckoutLoginProvider({ children }) {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const [intendedDestination, setIntendedDestination] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [unverifiedEmail, setUnverifiedEmail] = useState('')
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
  })

  useEffect(() => {
    if (!isOpen) return undefined

    const previousOverflow = document.body.style.overflow
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return
      setIsOpen(false)
      setIntendedDestination(null)
      setLoginError('')
      reset()
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [isOpen, reset])

  useEffect(() => {
    if (user?.role !== 'customer' || intendedDestination !== CHECKOUT_DESTINATION) {
      return
    }

    setIntendedDestination(null)
    setIsOpen(false)
    reset()
    navigate(CHECKOUT_DESTINATION)
  }, [user, intendedDestination, navigate, reset])

  const requestCheckoutLogin = useCallback(() => {
    if (user?.role === 'customer') {
      navigate(CHECKOUT_DESTINATION)
      return
    }

    toast.error('Please login first to place your order.')
    setIntendedDestination(CHECKOUT_DESTINATION)
    setLoginError('')
    setUnverifiedEmail('')
    setIsOpen(true)
  }, [navigate, user])

  const closeModal = useCallback(() => {
    setIntendedDestination(null)
    setIsOpen(false)
    setLoginError('')
    reset()
  }, [reset])

  function hideModalPreservingDestination() {
    setIsOpen(false)
    setLoginError('')
    reset()
  }

  async function submitLogin(values) {
    setLoginError('')
    setUnverifiedEmail('')
    try {
      const signedInUser = await login({
        identifier: values.identifier,
        password: values.password,
      })
      if (signedInUser.role !== 'customer') {
        setLoginError('Only customer accounts can place orders.')
      }
    } catch (error) {
      const message = error.response?.data?.message ||
        'Unable to sign in. Check your details and try again.'
      setLoginError(message)
      if (error.response?.data?.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(
          values.identifier.includes('@') ? values.identifier : '',
        )
      }
    }
  }

  return (
    <CheckoutLoginContext.Provider value={{ requestCheckoutLogin }}>
      {children}
      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal()
          }}
        >
          <section
            aria-labelledby="checkout-login-heading"
            aria-modal="true"
            className="relative my-auto w-full max-w-md overflow-hidden rounded-[1.75rem] border border-white/60 bg-white shadow-[0_30px_100px_rgba(2,6,23,0.28)]"
            role="dialog"
          >
            <div className="absolute inset-x-0 top-0 h-32 bg-[radial-gradient(circle_at_15%_20%,_rgba(16,185,129,0.18),_transparent_44%),radial-gradient(circle_at_90%_0%,_rgba(14,165,233,0.14),_transparent_40%)]" />
            <button
              type="button"
              aria-label="Close login"
              onClick={closeModal}
              className="absolute right-4 top-4 z-10 grid size-9 place-items-center rounded-xl border border-slate-200 bg-white/90 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <X size={18} aria-hidden="true" />
            </button>

            <div className="relative p-6 sm:p-8">
              <span className="grid size-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-800">
                <ShieldCheck size={23} aria-hidden="true" />
              </span>
              <p className="mt-5 text-xs font-black uppercase tracking-[0.14em] text-emerald-700">
                Secure checkout
              </p>
              <h2
                id="checkout-login-heading"
                className="mt-1 text-2xl font-black tracking-tight text-slate-950"
              >
                Sign in to continue
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Log in to place your order. Your cart will be saved while you sign in.
              </p>

              <form
                className="mt-6 space-y-4"
                onSubmit={handleSubmit(submitLogin)}
              >
                <label className="block">
                  <span className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800">
                    <Mail size={15} className="text-slate-400" aria-hidden="true" />
                    Email or mobile number
                  </span>
                  <input
                    {...register('identifier')}
                    autoComplete="username"
                    autoFocus
                    aria-label="Email or mobile number"
                    aria-invalid={Boolean(errors.identifier)}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                    placeholder="you@example.com"
                  />
                  {errors.identifier && (
                    <span role="alert" className="mt-1 block text-xs text-red-600">
                      {errors.identifier.message}
                    </span>
                  )}
                </label>

                <label className="block">
                  <span className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-800">
                    <KeyRound size={15} className="text-slate-400" aria-hidden="true" />
                    Password
                  </span>
                  <span className="relative block">
                    <input
                      {...register('password')}
                      autoComplete="current-password"
                      aria-label="Password"
                      aria-invalid={Boolean(errors.password)}
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 pr-12 text-sm outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                      placeholder="Enter your password"
                      type={showPassword ? 'text' : 'password'}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((current) => !current)}
                      className="absolute inset-y-0 right-0 grid w-12 place-items-center text-slate-400 transition hover:text-slate-700"
                    >
                      {showPassword
                        ? <EyeOff size={17} aria-hidden="true" />
                        : <Eye size={17} aria-hidden="true" />}
                    </button>
                  </span>
                  {errors.password && (
                    <span role="alert" className="mt-1 block text-xs text-red-600">
                      {errors.password.message}
                    </span>
                  )}
                </label>

                {loginError && (
                  <div
                    aria-live="polite"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                    role="alert"
                  >
                    {loginError}
                    {unverifiedEmail && (
                      <Link
                        className="ml-1 font-bold underline"
                        onClick={hideModalPreservingDestination}
                        state={{ email: unverifiedEmail }}
                        to="/verify-email"
                      >
                        Verify email
                      </Link>
                    )}
                  </div>
                )}

                <div className="flex justify-end">
                  <Link
                    className="text-sm font-bold text-emerald-700 hover:text-emerald-900"
                    onClick={hideModalPreservingDestination}
                    state={{ from: { pathname: CHECKOUT_DESTINATION } }}
                    to="/forgot-password"
                  >
                    Forgot password?
                  </Link>
                </div>

                <button
                  className="flex h-12 w-full items-center justify-center rounded-xl bg-emerald-700 px-5 text-sm font-black text-white shadow-lg shadow-emerald-900/15 transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={isSubmitting}
                  type="submit"
                >
                  {isSubmitting ? 'Signing in...' : 'Sign in and continue'}
                </button>
              </form>

              <p className="mt-5 text-center text-sm text-slate-500">
                New to BazaarBD?{' '}
                <Link
                  className="font-bold text-emerald-700 hover:text-emerald-900"
                  onClick={hideModalPreservingDestination}
                  state={{ from: { pathname: CHECKOUT_DESTINATION } }}
                  to="/register"
                >
                  Create an account
                </Link>
              </p>
            </div>
          </section>
        </div>
      )}
    </CheckoutLoginContext.Provider>
  )
}
