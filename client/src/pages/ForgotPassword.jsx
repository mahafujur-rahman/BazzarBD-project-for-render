import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import {
  forgotPassword,
  resetPassword,
  resendPasswordResetOtp,
  verifyPasswordResetOtp,
} from '../services/authService.js'
import { authNotifications } from '../utils/authNotifications.js'

const OTP_LIFETIME_MS = 120_000
const GENERIC_SEND_MESSAGE =
  'If an account exists for this email, a verification code has been sent.'
const passwordRules = [
  (value) => value.length >= 8,
  (value) => /[a-z]/.test(value),
  (value) => /[A-Z]/.test(value),
  (value) => /[0-9]/.test(value),
]

function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
}

function errorMessage(error, fallback) {
  return error.response?.data?.message || fallback
}

export default function ForgotPassword() {
  const navigate = useNavigate()
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [resetAuthorization, setResetAuthorization] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [expiresAt, setExpiresAt] = useState(0)
  const [secondsRemaining, setSecondsRemaining] = useState(0)

  const passwordStrength = useMemo(
    () => passwordRules.filter((rule) => rule(newPassword)).length,
    [newPassword],
  )

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  useEffect(() => {
    if (!expiresAt || step !== 'otp') return undefined

    const updateCountdown = () => {
      setSecondsRemaining(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)))
    }
    updateCountdown()
    const timer = window.setInterval(updateCountdown, 1000)
    return () => window.clearInterval(timer)
  }, [expiresAt, step])

  function startCountdown() {
    setExpiresAt(Date.now() + OTP_LIFETIME_MS)
    setSecondsRemaining(120)
  }

  async function submitEmail(event) {
    event.preventDefault()
    setBusy('sending')
    setError('')
    const normalizedEmail = email.trim().toLowerCase()

    try {
      await forgotPassword({ email: normalizedEmail })
      setEmail(normalizedEmail)
      setCode('')
      setStep('otp')
      startCountdown()
      authNotifications.info('Check your email', GENERIC_SEND_MESSAGE)
    } catch (requestError) {
      const message = errorMessage(
        requestError,
        'Unable to send a verification code. Please try again.',
      )
      setError(message)
      authNotifications.error('Unable to send code', message)
    } finally {
      setBusy('')
    }
  }

  async function resendCode() {
    if (busy || secondsRemaining > 0) return
    setBusy('resending')
    setError('')

    try {
      await resendPasswordResetOtp({ email })
      setCode('')
      startCountdown()
      authNotifications.info('Check your email', GENERIC_SEND_MESSAGE)
    } catch (requestError) {
      const message = errorMessage(
        requestError,
        'Unable to resend the verification code. Please try again.',
      )
      setError(message)
      authNotifications.error('Unable to resend code', message)
    } finally {
      setBusy('')
    }
  }

  async function submitCode(event) {
    event.preventDefault()
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit verification code.')
      return
    }

    setBusy('verifying')
    setError('')
    try {
      const result = await verifyPasswordResetOtp({ email, code })
      setResetAuthorization(result.resetAuthorization)
      setStep('password')
      authNotifications.success('Code verified', 'Choose a new password.')
    } catch (requestError) {
      const message = errorMessage(
        requestError,
        'The verification code is invalid or expired.',
      )
      setError(message)
      authNotifications.error('Code not verified', message)
    } finally {
      setBusy('')
    }
  }

  async function submitNewPassword(event) {
    event.preventDefault()
    if (passwordStrength !== passwordRules.length) {
      setError('Meet all password requirements before continuing.')
      return
    }

    setBusy('resetting')
    setError('')
    try {
      await resetPassword({ resetAuthorization, newPassword })
      authNotifications.success(
        'Password reset complete',
        'Your password has been updated. Sign in with your new password.',
      )
      navigate('/login', { replace: true })
    } catch (requestError) {
      const message = errorMessage(
        requestError,
        'Unable to reset your password. Request a new verification code and try again.',
      )
      setError(message)
      authNotifications.error('Unable to reset password', message)
    } finally {
      setBusy('')
    }
  }

  const loading = Boolean(busy)
  const passwordStrengthLabel = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'][
    passwordStrength
  ]

  return (
    <div className="relative flex min-h-[calc(100svh-8rem)] items-center justify-center overflow-hidden px-4 py-10 sm:px-6 sm:py-14">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(16,185,129,0.12),transparent_42%),radial-gradient(ellipse_at_bottom_right,rgba(14,165,233,0.10),transparent_40%)]" />
      <section
        key={step}
        role="dialog"
        aria-modal="true"
        aria-labelledby="password-reset-title"
        className="password-reset-step-enter relative my-auto w-full max-w-lg overflow-hidden rounded-[1.75rem] border border-white/80 bg-white/75 p-6 shadow-[0_28px_90px_rgba(15,23,42,0.18)] backdrop-blur-2xl sm:p-9"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-emerald-200/50 blur-3xl"
        />
        <div className="relative">
          <div className="flex items-center justify-between gap-4">
            <Link
              to="/login"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-emerald-800"
            >
              <ArrowLeft size={17} aria-hidden="true" />
              Back to login
            </Link>
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
              Step {step === 'email' ? '1' : step === 'otp' ? '2' : '3'} of 3
            </span>
          </div>

          <div
            aria-hidden="true"
            className="mt-5 h-1.5 overflow-hidden rounded-full bg-slate-100"
          >
            <div
              className={`h-full rounded-full bg-emerald-600 transition-all duration-500 ${
                step === 'email' ? 'w-1/3' : step === 'otp' ? 'w-2/3' : 'w-full'
              }`}
            />
          </div>

          <div className="mt-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 shadow-inner">
            {loading ? (
              <LoaderCircle className="h-7 w-7 animate-spin" aria-hidden="true" />
            ) : step === 'email' ? (
              <Mail className="h-7 w-7" aria-hidden="true" />
            ) : step === 'otp' ? (
              <ShieldCheck className="h-7 w-7" aria-hidden="true" />
            ) : (
              <KeyRound className="h-7 w-7" aria-hidden="true" />
            )}
          </div>

          {step === 'email' && (
            <>
              <p className="mt-5 text-xs font-extrabold uppercase tracking-[0.16em] text-emerald-700">
                Account recovery
              </p>
              <h1
                id="password-reset-title"
                className="mt-2 text-3xl font-black tracking-tight text-slate-950"
              >
                Forgot password?
              </h1>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                Enter your email address and we’ll send a 6-digit code if an
                account matches.
              </p>
              <form onSubmit={submitEmail} className="mt-7 space-y-4">
                <label className="block text-sm font-bold text-slate-700">
                  Email address
                  <input
                    type="email"
                    autoComplete="email"
                    autoFocus
                    required
                    maxLength={254}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    disabled={loading}
                    placeholder="you@example.com"
                    className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-white/90 px-4 text-sm font-normal outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 disabled:opacity-60"
                  />
                </label>
                <button
                  type="submit"
                  disabled={loading || !email.trim()}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-extrabold text-white shadow-lg shadow-emerald-900/15 transition hover:-translate-y-0.5 hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                >
                  {busy === 'sending' ? (
                    <><LoaderCircle className="h-4 w-4 animate-spin" /> Sending code…</>
                  ) : (
                    'Send Verification Code'
                  )}
                </button>
              </form>
            </>
          )}

          {step === 'otp' && (
            <>
              <p className="mt-5 text-xs font-extrabold uppercase tracking-[0.16em] text-emerald-700">
                Email verification
              </p>
              <h1
                id="password-reset-title"
                className="mt-2 text-3xl font-black tracking-tight text-slate-950"
              >
                Check your inbox
              </h1>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                Enter the 6-digit code sent to{' '}
                <span className="font-bold text-slate-800">{email}</span>. The
                code expires in 2 minutes.
              </p>
              <form onSubmit={submitCode} className="mt-7 space-y-4">
                <label className="block text-sm font-bold text-slate-700">
                  Verification code
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    required
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={code}
                    onChange={(event) =>
                      setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    disabled={loading}
                    placeholder="000000"
                    className="mt-2 h-14 w-full rounded-xl border border-slate-200 bg-white/90 px-4 text-center font-mono text-2xl font-black tracking-[0.55em] outline-none transition placeholder:text-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 disabled:opacity-60"
                  />
                </label>
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-slate-500">
                    Code expires in{' '}
                    <strong className="font-bold tabular-nums text-slate-800">
                      {formatCountdown(secondsRemaining)}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={resendCode}
                    disabled={loading || secondsRemaining > 0}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 font-bold text-emerald-800 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:text-slate-400"
                  >
                    {busy === 'resending' ? (
                      <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    {secondsRemaining > 0
                      ? `Resend in ${formatCountdown(secondsRemaining)}`
                      : 'Resend code'}
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={loading || code.length !== 6}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-extrabold text-white shadow-lg shadow-emerald-900/15 transition hover:-translate-y-0.5 hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                >
                  {busy === 'verifying' ? (
                    <><LoaderCircle className="h-4 w-4 animate-spin" /> Verifying code…</>
                  ) : (
                    'Verify Code'
                  )}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setStep('email')
                    setCode('')
                    setError('')
                  }}
                  className="w-full rounded-lg py-2 text-sm font-semibold text-slate-500 transition hover:text-emerald-800 disabled:opacity-50"
                >
                  Use a different email
                </button>
              </form>
            </>
          )}

          {step === 'password' && (
            <>
              <p className="mt-5 text-xs font-extrabold uppercase tracking-[0.16em] text-emerald-700">
                Almost done
              </p>
              <h1
                id="password-reset-title"
                className="mt-2 text-3xl font-black tracking-tight text-slate-950"
              >
                Create a new password
              </h1>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                Choose a strong password you have not used for this account.
              </p>
              <form onSubmit={submitNewPassword} className="mt-7 space-y-4">
                <label className="block text-sm font-bold text-slate-700">
                  New password
                  <span className="relative mt-2 block">
                    <LockKeyhole
                      className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      autoFocus
                      required
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      disabled={loading}
                      className="h-12 w-full rounded-xl border border-slate-200 bg-white/90 pl-11 pr-12 text-sm font-normal outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 disabled:opacity-60"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((visible) => !visible)}
                      className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </span>
                </label>

                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600">Password strength</span>
                    <span className="font-bold text-slate-700">{passwordStrengthLabel}</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Password strength"
                    aria-valuemin={0}
                    aria-valuemax={4}
                    aria-valuenow={passwordStrength}
                    className="mt-2 grid grid-cols-4 gap-1.5"
                  >
                    {passwordRules.map((rule, index) => (
                      <span
                        key={index}
                        className={`h-1.5 rounded-full transition-colors ${
                          index < passwordStrength
                            ? passwordStrength < 2
                              ? 'bg-rose-500'
                              : passwordStrength < 4
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            : 'bg-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                  <ul className="mt-3 grid gap-1.5 text-xs sm:grid-cols-2">
                    {[
                      'At least 8 characters',
                      'One lowercase letter',
                      'One uppercase letter',
                      'One number',
                    ].map((requirement, index) => {
                      const met = passwordRules[index](newPassword)
                      return (
                        <li
                          key={requirement}
                          className={`flex items-center gap-1.5 ${met ? 'text-emerald-700' : 'text-slate-500'}`}
                        >
                          <CheckCircle2
                            className={`h-3.5 w-3.5 ${met ? 'text-emerald-600' : 'text-slate-300'}`}
                            aria-hidden="true"
                          />
                          {requirement}
                        </li>
                      )
                    })}
                  </ul>
                </div>

                <button
                  type="submit"
                  disabled={loading || passwordStrength !== passwordRules.length}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-extrabold text-white shadow-lg shadow-emerald-900/15 transition hover:-translate-y-0.5 hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                >
                  {busy === 'resetting' ? (
                    <><LoaderCircle className="h-4 w-4 animate-spin" /> Updating password…</>
                  ) : (
                    'Update Password'
                  )}
                </button>
              </form>
            </>
          )}

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium leading-5 text-rose-800"
            >
              {error}
            </p>
          )}

          <p className="mt-6 border-t border-slate-200/80 pt-4 text-center text-xs leading-5 text-slate-500">
            Your verification code is private. BazaarBD will never ask you to
            share it.
          </p>
        </div>
      </section>
    </div>
  )
}
