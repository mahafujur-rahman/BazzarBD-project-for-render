import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  LoaderCircle,
  MailCheck,
  RefreshCcw,
} from 'lucide-react'
import {
  resendEmailVerification,
} from '../services/authService.js'
import { useAuth } from '../context/AuthContext.jsx'

export default function VerifyEmail() {
  const location = useLocation()
  const navigate = useNavigate()
  const { verifyEmail: verifyEmailAccount } = useAuth()
  const [email, setEmail] = useState(location.state?.email || '')
  const [code, setCode] = useState('')
  const [status, setStatus] = useState('waiting')
  const [message, setMessage] = useState(
    location.state?.verificationEmailSent === false
      ? 'We could not deliver the code. Request another code below.'
      : '',
  )
  const [secondsRemaining, setSecondsRemaining] = useState(
    location.state?.resendAfterSeconds ||
      (location.state?.verificationEmailSent ? 120 : 0),
  )
  const [codeLifetimeSeconds, setCodeLifetimeSeconds] = useState(
    location.state?.resendAfterSeconds || 120,
  )

  useEffect(() => {
    if (secondsRemaining <= 0) return undefined
    const timer = window.setTimeout(
      () => setSecondsRemaining((remaining) => Math.max(remaining - 1, 0)),
      1000,
    )
    return () => window.clearTimeout(timer)
  }, [secondsRemaining])

  function formatCountdown(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return `${minutes}:${String(seconds).padStart(2, '0')}`
  }

  function formatCodeLifetime(totalSeconds) {
    if (totalSeconds % 60 === 0) {
      const minutes = totalSeconds / 60
      return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
    }
    return `${totalSeconds} seconds`
  }

  async function submitCode(event) {
    event.preventDefault()
    setStatus('verifying')
    setMessage('')
    try {
      await verifyEmailAccount({ email, code })
      setStatus('success')
      setMessage('Your email is verified. Redirecting to your account...')
      navigate('/account', { replace: true })
    } catch (error) {
      setStatus('error')
      setMessage(
        error.response?.data?.message ||
          'The code is invalid or has expired. Request a new code and try again.',
      )
    }
  }

  async function resend() {
    if (!email || secondsRemaining > 0) return
    setStatus('resending')
    setMessage('')
    try {
      const result = await resendEmailVerification({ email })
      setStatus('waiting')
      const lifetime = result?.resendAfterSeconds || 120
      setCodeLifetimeSeconds(lifetime)
      setSecondsRemaining(lifetime)
      setMessage(
        'If the account exists and needs verification, a new code will be sent. Check your inbox.',
      )
    } catch (error) {
      setStatus('error')
      setMessage(
        error.response?.data?.message || 'Unable to resend the verification code.',
      )
    }
  }

  const busy = status === 'verifying' || status === 'resending'

  return (
    <div className="relative min-h-[620px] overflow-hidden bg-slate-50 px-4 py-12 sm:py-16">
      <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.14),_transparent_38%)]" />
      <div className="relative mx-auto max-w-lg">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 text-center shadow-[0_24px_70px_rgba(15,23,42,0.09)] sm:p-8">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
            {busy ? (
              <LoaderCircle className="h-6 w-6 animate-spin" />
            ) : status === 'success' ? (
              <CheckCircle2 className="h-7 w-7" />
            ) : (
              <MailCheck className="h-7 w-7" />
            )}
          </div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-emerald-700">
            Email verification
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-950 sm:text-3xl">
            {status === 'success'
              ? 'Email verified'
              : 'Verify your email'}
          </h1>
          <p
            role={status === 'error' ? 'alert' : 'status'}
            className="mt-3 text-sm leading-6 text-slate-600"
          >
            {message ||
              (status === 'success'
                ? 'Your account is now ready to use.'
                : `Enter the 6-digit code sent to your email. The code expires in ${formatCodeLifetime(codeLifetimeSeconds)} and can only be used once.`)}
          </p>

          {status !== 'success' && (
            <>
              <form onSubmit={submitCode} className="mt-6 space-y-4 text-left">
                <label className="block text-xs font-bold text-slate-600">
                  Email address
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                    disabled={busy}
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 disabled:bg-slate-100"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-600">
                  6-digit verification code
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(event) =>
                      setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    pattern="[0-9]{6}"
                    maxLength={6}
                    placeholder="000000"
                    aria-label="6-digit verification code"
                    required
                    disabled={busy}
                    className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-center text-lg font-bold tracking-[0.5em] outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 disabled:bg-slate-100"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy || !email || code.length !== 6}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {status === 'verifying' ? 'Verifying...' : 'Verify email'}
                </button>
              </form>

              <div className="mt-4">
                <button
                  type="button"
                  onClick={resend}
                  disabled={busy || !email || secondsRemaining > 0}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white text-sm font-bold text-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCcw className="h-4 w-4" />
                  {secondsRemaining > 0
                    ? `Resend code in ${formatCountdown(secondsRemaining)}`
                    : status === 'resending'
                      ? 'Sending code...'
                      : 'Resend code'}
                </button>
              </div>
            </>
          )}

        </section>
      </div>
    </div>
  )
}
