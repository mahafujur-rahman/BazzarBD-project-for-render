import { useMutation, useQuery } from '@tanstack/react-query'
import {
  getPaymentStatus,
  retryPayment,
} from '../services/paymentService.js'

export function usePaymentStatus(paymentId, guestAccessToken, enabled = true) {
  return useQuery({
    queryKey: ['payment-status', paymentId, Boolean(guestAccessToken)],
    queryFn: () => getPaymentStatus(paymentId, guestAccessToken),
    enabled: enabled && Boolean(paymentId),
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'pending' ? 2500 : false
    },
  })
}

export function useRetryPayment() {
  return useMutation({
    mutationFn: ({ paymentId, guestAccessToken }) =>
      retryPayment(paymentId, guestAccessToken),
  })
}
