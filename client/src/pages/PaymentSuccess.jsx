import { useSearchParams } from 'react-router-dom'
import { usePaymentStatus } from '../hooks/usePayment.js'
import PaymentStatusCard from '../components/PaymentStatusCard.jsx'

export default function PaymentSuccess() {
  const [params] = useSearchParams()
  const attemptId = params.get('attemptId')
  const guestAccessToken = sessionStorage.getItem('guestOrderAccessToken')
  const { data, isLoading, isError } = usePaymentStatus(
    attemptId,
    guestAccessToken,
  )

  if (isLoading) {
    return <p role="status" className="p-8 text-center text-slate-600">Verifying payment...</p>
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
      variant={data?.status === 'paid' ? 'success' : 'pending'}
      eyebrow="Payment verification"
      title={data?.status === 'paid' ? 'Payment confirmed' : 'Payment verification pending'}
      description="This page uses the backend-verified payment state."
      status={data?.status}
    />
  )
}
