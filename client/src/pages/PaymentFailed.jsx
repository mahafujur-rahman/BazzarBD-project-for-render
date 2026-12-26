import { useSearchParams } from 'react-router-dom'
import { usePaymentStatus, useRetryPayment } from '../hooks/usePayment.js'
import PaymentStatusCard from '../components/PaymentStatusCard.jsx'

export default function PaymentFailed() {
  const [params] = useSearchParams()
  const attemptId = params.get('attemptId')
  const guestAccessToken = sessionStorage.getItem('guestOrderAccessToken')
  const { data, isLoading, isError } = usePaymentStatus(
    attemptId,
    guestAccessToken,
  )
  const retry = useRetryPayment()

  async function handleRetry() {
    const result = await retry.mutateAsync({
      paymentId: attemptId,
      guestAccessToken,
    })
    if (result.redirectUrl) window.location.assign(result.redirectUrl)
  }

  if (isLoading) {
    return <p role="status" className="p-8 text-center text-slate-600">Checking payment status...</p>
  }
  if (isError) {
    return (
      <PaymentStatusCard
        variant="failed"
        eyebrow="Payment verification"
        title="Unable to verify payment"
        description="The backend could not confirm this payment attempt."
      />
    )
  }

  return (
    <PaymentStatusCard
      variant="failed"
      eyebrow="Payment result"
      title="Payment not completed"
      description="The backend did not confirm a successful payment."
      status={data?.status || 'unknown'}
    >
      {['failed', 'cancelled'].includes(data?.status) && (
        <button
          onClick={handleRetry}
          disabled={retry.isPending}
          className="mt-5 h-11 w-full rounded-xl bg-emerald-700 px-5 text-sm font-black text-white transition hover:bg-emerald-800 disabled:opacity-50"
        >
          {retry.isPending ? 'Retrying payment...' : 'Retry payment'}
        </button>
      )}
      {data?.status === 'pending' && (
        <p className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          The gateway has not confirmed a final result yet. Please wait before retrying.
        </p>
      )}
      {retry.isError && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {retry.error?.response?.data?.message || 'Unable to retry this payment.'}
        </p>
      )}
    </PaymentStatusCard>
  )
}
