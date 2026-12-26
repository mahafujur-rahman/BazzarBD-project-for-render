import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { toast } from 'sonner'
import { adminApi } from '../services/adminService.js'

export function useAdminDashboard(params) {
  return useQuery({
    queryKey: ['admin-dashboard', params],
    queryFn: () => adminApi.dashboard(params),
  })
}

export function useAdminProducts(params) {
  return useQuery({
    queryKey: ['admin-products', params],
    queryFn: () => adminApi.products(params),
  })
}

export function useAdminProduct(id) {
  return useQuery({
    queryKey: ['admin-product', id],
    queryFn: () => adminApi.product(id),
    enabled: Boolean(id),
  })
}

export function useAdminCategories() {
  return useQuery({
    queryKey: ['admin-categories'],
    queryFn: adminApi.categories,
  })
}

export function useAdminOrders(params) {
  return useQuery({
    queryKey: ['admin-orders', params],
    queryFn: () => adminApi.orders(params),
  })
}

export function useAdminOrder(id) {
  return useQuery({
    queryKey: ['admin-order', id],
    queryFn: () => adminApi.order(id),
    enabled: Boolean(id),
  })
}

export function useAdminCustomers(params) {
  return useQuery({
    queryKey: ['admin-customers', params],
    queryFn: () => adminApi.customers(params),
  })
}

export function useAdminCustomer(id) {
  return useQuery({
    queryKey: ['admin-customer', id],
    queryFn: () => adminApi.customer(id),
    enabled: Boolean(id),
  })
}

export function useAdminInventory(params) {
  return useQuery({
    queryKey: ['admin-inventory', params],
    queryFn: () => adminApi.inventory(params),
  })
}

export function useAdminInventoryMovements(params) {
  return useQuery({
    queryKey: ['admin-inventory-movements', params],
    queryFn: () => adminApi.inventoryMovements(params),
  })
}

export function useAdminPayments(params) {
  return useQuery({
    queryKey: ['admin-payments', params],
    queryFn: () => adminApi.payments(params),
  })
}

export function useAdminSettings() {
  return useQuery({
    queryKey: ['admin-settings'],
    queryFn: adminApi.settings,
  })
}

export function useAdminMutation(action, invalidates = []) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: action,
    onError: (error) => toast.error(
      error.response?.data?.message || 'The admin action could not be completed.',
    ),
    onSuccess: () =>
      invalidates.forEach((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
  })
}
