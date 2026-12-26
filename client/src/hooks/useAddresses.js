import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  addAddress,
  deleteAddress,
  getAddresses,
  updateAddress,
} from '../services/addressService.js'
import { useAuth } from '../context/AuthContext.jsx'

export function useAddresses() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['addresses'],
    queryFn: getAddresses,
    enabled: Boolean(user),
  })
  const addMutation = useMutation({
    mutationFn: addAddress,
    onSuccess: (addresses) =>
      queryClient.setQueryData(['addresses'], addresses),
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => updateAddress(id, payload),
    onSuccess: (addresses) =>
      queryClient.setQueryData(['addresses'], addresses),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteAddress,
    onSuccess: (addresses) =>
      queryClient.setQueryData(['addresses'], addresses),
  })

  return {
    addresses: query.data || [],
    isLoading: query.isLoading,
    isError: query.isError,
    add: addMutation.mutateAsync,
    update: updateMutation.mutateAsync,
    remove: deleteMutation.mutateAsync,
  }
}
