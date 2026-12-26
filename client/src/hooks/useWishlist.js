import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext.jsx'
import {
  addWishlistItem,
  getWishlist,
  removeWishlistItem,
} from '../services/wishlistService.js'

export function useWishlist() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['wishlist'],
    queryFn: getWishlist,
    enabled: Boolean(user),
  })
  const addMutation = useMutation({
    mutationFn: addWishlistItem,
    onSuccess: (wishlist) =>
      queryClient.setQueryData(['wishlist'], wishlist),
  })
  const removeMutation = useMutation({
    mutationFn: removeWishlistItem,
    onSuccess: (wishlist) =>
      queryClient.setQueryData(['wishlist'], wishlist),
  })

  return {
    wishlist: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    addItem: addMutation.mutateAsync,
    removeItem: removeMutation.mutateAsync,
  }
}
