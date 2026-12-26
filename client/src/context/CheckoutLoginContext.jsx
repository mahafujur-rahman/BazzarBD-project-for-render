import { createContext, useContext } from 'react'

export const CheckoutLoginContext = createContext(null)

export function useCheckoutLogin() {
  const context = useContext(CheckoutLoginContext)
  if (!context) {
    throw new Error('useCheckoutLogin must be used within CheckoutLoginProvider')
  }
  return context
}
