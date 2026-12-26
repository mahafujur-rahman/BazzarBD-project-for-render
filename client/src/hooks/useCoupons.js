import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  archiveCoupon,
  createCoupon,
  getAdminCoupons,
  updateCoupon,
  validateCoupon,
} from '../services/couponService.js'

export function useValidateCoupon() {
  return useMutation({ mutationFn: validateCoupon })
}

export function useAdminCoupons() {
  return useQuery({
    queryKey: ['admin-coupons'],
    queryFn: getAdminCoupons,
  })
}

export function useCouponMutation(action) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: action,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['admin-coupons'] }),
  })
}

export function useCreateCoupon() {
  return useCouponMutation(createCoupon)
}

export function useUpdateCoupon() {
  return useCouponMutation(({ id, payload }) =>
    updateCoupon(id, payload),
  )
}

export function useArchiveCoupon() {
  return useCouponMutation(archiveCoupon)
}
