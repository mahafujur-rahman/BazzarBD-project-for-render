import { useEffect } from 'react'
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext.jsx'
import {
  addCartItem,
  clearCart,
  getCart,
  mergeStoredGuestCart,
  removeCartItem,
  updateCartItem,
} from '../services/cartService.js'
import {
  clearGuestCart,
  loadGuestCart,
  saveGuestCart,
} from '../utils/cartStorage.js'
import { getProductById } from '../services/catalogService.js'

export function useCart() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const guestCartQuery = useQuery({
    queryKey: ['guest-cart'],
    queryFn: loadGuestCart,
    enabled: !user,
    initialData: loadGuestCart,
  })
  const guestCart = guestCartQuery.data || []
  const guestProductIds = [...new Set(guestCart.map((item) => item.productId))]
  const guestDetails = useQueries({
    queries: guestProductIds.map((productId) => ({
      queryKey: ['product-by-id', productId],
      queryFn: () => getProductById(productId),
      enabled: !user,
    })),
  })
  const guestProducts = new Map(
    guestProductIds.map((productId, index) => [productId, guestDetails[index]?.data]),
  )
  const guestItems = guestCart.map((item) => ({
    ...item,
    product: guestProducts.get(item.productId),
  }))

  const serverCart = useQuery({
    queryKey: ['cart'],
    queryFn: getCart,
    enabled: Boolean(user),
  })

  useEffect(() => {
    if (!user) return undefined
    let active = true
    mergeStoredGuestCart()
      .then((result) => {
        if (!active) return
        queryClient.setQueryData(['guest-cart'], loadGuestCart())
        if (result?.cart) queryClient.setQueryData(['cart'], result.cart)
        return queryClient.invalidateQueries({ queryKey: ['cart'] })
      })
      .catch(() => {
        if (active) queryClient.invalidateQueries({ queryKey: ['cart'] })
      })

    return () => {
      active = false
    }
  }, [user, queryClient])

  const addMutation = useMutation({
    mutationFn: addCartItem,
    onSuccess: (cart) =>
      queryClient.setQueryData(['cart'], cart),
  })
  const updateMutation = useMutation({
    mutationFn: ({ itemId, quantity }) =>
      updateCartItem(itemId, quantity),
    onSuccess: (cart) =>
      queryClient.setQueryData(['cart'], cart),
  })
  const removeMutation = useMutation({
    mutationFn: removeCartItem,
    onSuccess: (cart) =>
      queryClient.setQueryData(['cart'], cart),
  })
  const clearMutation = useMutation({
    mutationFn: clearCart,
    onSuccess: (cart) =>
      queryClient.setQueryData(['cart'], cart),
  })

  async function mergeGuestCart() {
    if (!user) return null
    const result = await mergeStoredGuestCart()
    queryClient.setQueryData(['guest-cart'], loadGuestCart())
    if (result?.cart) queryClient.setQueryData(['cart'], result.cart)
    if (result) await queryClient.invalidateQueries({ queryKey: ['cart'] })
    return result
  }

  async function addItem(productId, variantId, quantity = 1) {
    if (user) {
      return addMutation.mutateAsync({ productId, variantId, quantity })
    }
    const items = loadGuestCart()
    const existing = items.find(
      (item) =>
        item.productId === productId &&
        item.variantId === variantId,
    )
    if (existing) {
      existing.quantity += quantity
    } else {
      items.push({ productId, variantId, quantity })
    }
    saveGuestCart(items)
    queryClient.setQueryData(['guest-cart'], items)
  }

  async function updateItem(itemId, quantity) {
    if (user) {
      return updateMutation.mutateAsync({ itemId, quantity })
    }
    const items = loadGuestCart()
    const item = items.find(
      (entry) => `${entry.productId}:${entry.variantId}` === itemId,
    )
    if (item) item.quantity = quantity
    saveGuestCart(items)
    queryClient.setQueryData(['guest-cart'], items)
  }

  async function removeItem(itemId) {
    if (user) return removeMutation.mutateAsync(itemId)
    const items = loadGuestCart().filter(
      (entry) => `${entry.productId}:${entry.variantId}` !== itemId,
    )
    saveGuestCart(items)
    queryClient.setQueryData(['guest-cart'], items)
  }

  async function clear() {
    if (user) return clearMutation.mutateAsync()
    clearGuestCart()
    queryClient.setQueryData(['guest-cart'], [])
  }

  return {
    cart: user ? serverCart.data : { items: guestItems },
    isLoading: user
      ? serverCart.isLoading
      : guestCart.length > 0 && guestDetails.some((query) => query.isLoading),
    isError: user ? serverCart.isError : false,
    addItem,
    updateItem,
    removeItem,
    clear,
    mergeGuestCart,
  }
}
