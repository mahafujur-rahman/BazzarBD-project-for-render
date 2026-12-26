import {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react'
import { api } from '../api.js'
import { useAuth } from './AuthContext.jsx'

const CartContext = createContext(null)
const storageKey = 'ecommerce_guest_cart'

function readGuestCart() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || []
  } catch {
    return []
  }
}

export function CartProvider({ children }) {
  const { user } = useAuth()
  const [guestItems, setGuestItems] = useState(readGuestCart)
  const [serverItems, setServerItems] = useState([])

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(guestItems))
  }, [guestItems])

  useEffect(() => {
    if (!user) {
      setServerItems([])
      return
    }
    api
      .get('/cart')
      .then(({ data }) => setServerItems(data.data.items || []))
      .catch(() => setServerItems([]))
  }, [user])

  async function addItem({ product, variant, quantity = 1 }) {
    if (!user) {
      setGuestItems((current) => {
        const existing = current.find(
          (item) =>
            item.productId === product._id &&
            item.variantId === variant._id,
        )
        if (existing) {
          return current.map((item) =>
            item === existing
              ? { ...item, quantity: item.quantity + quantity }
              : item,
          )
        }
        return [
          ...current,
          {
            productId: product._id,
            variantId: variant._id,
            quantity,
            product,
            variant,
          },
        ]
      })
      return
    }

    const { data } = await api.post('/cart', {
      productId: product._id,
      variantId: variant._id,
      quantity,
    })
    setServerItems(data.data.items)
  }

  async function updateQuantity(productId, variantId, quantity) {
    if (!user) {
      setGuestItems((current) =>
        current.map((item) =>
          item.productId === productId && item.variantId === variantId
            ? { ...item, quantity }
            : item,
        ),
      )
      return
    }
    const { data } = await api.put('/cart', {
      productId,
      variantId,
      quantity,
    })
    setServerItems(data.data.items)
  }

  async function removeItem(productId, variantId) {
    if (!user) {
      setGuestItems((current) =>
        current.filter(
          (item) =>
            item.productId !== productId || item.variantId !== variantId,
        ),
      )
      return
    }
    const { data } = await api.delete(`/cart/${productId}/${variantId}`)
    setServerItems(data.data.items)
  }

  const items = user ? serverItems : guestItems
  const value = { items, addItem, updateQuantity, removeItem }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart must be used within CartProvider')
  return context
}
