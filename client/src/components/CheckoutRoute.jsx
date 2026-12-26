import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useCheckoutLogin } from '../context/CheckoutLoginContext.jsx'
import Checkout from '../pages/Checkout.jsx'

export default function CheckoutRoute() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { requestCheckoutLogin } = useCheckoutLogin()
  const prompted = useRef(false)

  useEffect(() => {
    if (user || prompted.current) return
    prompted.current = true
    requestCheckoutLogin()
    navigate('/cart', { replace: true })
  }, [user, requestCheckoutLogin, navigate])

  if (!user) {
    return (
      <div className="grid min-h-[50vh] place-items-center px-4 text-center text-sm font-medium text-slate-500" role="status">
        Opening secure checkout sign in…
      </div>
    )
  }

  return <Checkout />
}
