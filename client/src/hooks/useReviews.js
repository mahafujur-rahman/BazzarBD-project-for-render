import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createReview,
  getAdminReviews,
  getMyReviews,
  getProductReviews,
  moderateReview,
} from '../services/reviewService.js'

export function useProductReviews(productId) {
  return useQuery({
    queryKey: ['product-reviews', productId],
    queryFn: () => getProductReviews(productId),
    enabled: Boolean(productId),
  })
}

export function useCreateReview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createReview,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['product-reviews'] })
      queryClient.invalidateQueries({ queryKey: ['my-reviews'] })
    },
  })
}

export function useMyReviews() {
  return useQuery({
    queryKey: ['my-reviews'],
    queryFn: getMyReviews,
  })
}

export function useAdminReviews() {
  return useQuery({
    queryKey: ['admin-reviews'],
    queryFn: getAdminReviews,
  })
}

export function useModerateReview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }) => moderateReview(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-reviews'] })
      queryClient.invalidateQueries({ queryKey: ['product-reviews'] })
      queryClient.invalidateQueries({ queryKey: ['product'] })
      queryClient.invalidateQueries({ queryKey: ['products'] })
    },
  })
}
