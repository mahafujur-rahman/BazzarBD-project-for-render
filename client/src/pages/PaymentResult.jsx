import { useParams } from 'react-router-dom'
import PaymentStatusCard from '../components/PaymentStatusCard.jsx'

export default function PaymentResult() {
  const { result } = useParams()
  const messages = {
    success: 'Order placed. Online payment is verified through the gateway.',
    fail: 'Payment failed. Please try again.',
    cancel: 'Payment was cancelled.',
  }

  const variant = result === 'success'
    ? 'success'
    : result === 'cancel'
      ? 'pending'
      : 'failed'

  return (
    <PaymentStatusCard
      variant={variant}
      eyebrow="Payment result"
      title={messages[result] || 'Payment result'}
      description="Your order and payment state are shown from the backend."
    />
  )
}
