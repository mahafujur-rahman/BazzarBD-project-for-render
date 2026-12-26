import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  cancelOrder,
  createOrder,
  getMyOrders,
  getOrder,
  quoteCheckout,
  trackOrder,
} from '../services/checkoutService.js'

export function useCheckoutQuote(payload, enabled) {
  return useQuery({
    queryKey: ['checkout-quote', payload],
    queryFn: () => quoteCheckout(payload),
    enabled,
  })
}

export function useCreateOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ payload, idempotencyKey }) =>
      createOrder(payload, idempotencyKey),
    onSuccess: () => {
      queryClient.setQueryData(['cart'], { items: [] })
      queryClient.invalidateQueries({ queryKey: ['my-orders'] })
    },
  })
}

export function useMyOrders() {
  return useQuery({
    queryKey: ['my-orders'],
    queryFn: getMyOrders,
  })
}

export function useOrder(id) {
  return useQuery({
    queryKey: ['order', id],
    queryFn: () => getOrder(id),
    enabled: Boolean(id),
  })
}

export function useCancelOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (variables) =>
      typeof variables === 'string'
        ? cancelOrder(variables)
        : cancelOrder(variables.id, variables),
    onSuccess: (_order, variables) => {
      const id = typeof variables === 'string' ? variables : variables.id
      queryClient.invalidateQueries({ queryKey: ['order', id] })
      queryClient.invalidateQueries({ queryKey: ['my-orders'] })
    },
  })
}

export function useTrackOrder() {
  return useMutation({ mutationFn: trackOrder })
}
