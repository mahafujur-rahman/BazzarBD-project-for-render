import { Navigate, Route, Routes } from 'react-router-dom'
import PublicLayout from './components/PublicLayout.jsx'
import RoleRouteBoundary from './components/RoleRouteBoundary.jsx'
import Account from './pages/Account.jsx'
import Cart from './pages/Cart.jsx'
import ForgotPassword from './pages/ForgotPassword.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'
import NotFound from './pages/NotFound.jsx'
import ProductDetail from './pages/ProductDetail.jsx'
import Products from './pages/Products.jsx'
import Register from './pages/Register.jsx'
import Wishlist from './pages/Wishlist.jsx'
import OrderSuccess from './pages/OrderSuccess.jsx'
import OrderHistory from './pages/OrderHistory.jsx'
import OrderDetails from './pages/OrderDetails.jsx'
import Addresses from './pages/Addresses.jsx'
import GuestLookup from './pages/GuestLookup.jsx'
import AdminLayout from './components/AdminLayout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import AdminDashboard from './pages/AdminDashboard.jsx'
import AdminProducts from './pages/AdminProducts.jsx'
import AdminCategories from './pages/AdminCategories.jsx'
import AdminOrders from './pages/AdminOrders.jsx'
import AdminOrderDetails from './pages/AdminOrderDetails.jsx'
import AdminCustomers from './pages/AdminCustomers.jsx'
import AdminInventory from './pages/AdminInventory.jsx'
import AdminPayments from './pages/AdminPayments.jsx'
import AdminSettings from './pages/AdminSettings.jsx'
import AdminCustomerDetails from './pages/AdminCustomerDetails.jsx'
import PaymentPending from './pages/PaymentPending.jsx'
import PaymentSuccess from './pages/PaymentSuccess.jsx'
import PaymentFailed from './pages/PaymentFailed.jsx'
import ReviewHistory from './pages/ReviewHistory.jsx'
import AdminReviews from './pages/AdminReviews.jsx'
import AdminCoupons from './pages/AdminCoupons.jsx'
import VerifyEmail from './pages/VerifyEmail.jsx'
import ProductCreate from './pages/ProductCreate.jsx'
import ProductEdit from './pages/ProductEdit.jsx'
import PrivacySecurity from './pages/PrivacySecurity.jsx'
import CheckoutRoute from './components/CheckoutRoute.jsx'
import SuperAdmin from './pages/SuperAdmin.jsx'

export default function App() {
  return (
    <RoleRouteBoundary>
      <Routes>
        <Route path="/super-admin" element={<SuperAdmin />} />
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="products" element={<Products />} />
          <Route path="products/:slug" element={<ProductDetail />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<Navigate to="/forgot-password" replace />} />
          <Route path="verify-email" element={<VerifyEmail />} />
          <Route path="account" element={<ProtectedRoute role="customer"><Account /></ProtectedRoute>} />
          <Route path="privacy-security" element={<ProtectedRoute role="customer"><PrivacySecurity /></ProtectedRoute>} />
          <Route path="cart" element={<Cart />} />
          <Route
            path="wishlist"
            element={
              <ProtectedRoute role="customer">
                <Wishlist />
              </ProtectedRoute>
            }
          />
          <Route path="checkout" element={<CheckoutRoute />} />
          <Route path="order-success" element={<OrderSuccess />} />
          <Route path="orders" element={<ProtectedRoute role="customer"><OrderHistory /></ProtectedRoute>} />
          <Route path="orders/:id" element={<ProtectedRoute role="customer"><OrderDetails /></ProtectedRoute>} />
          <Route path="addresses" element={<ProtectedRoute role="customer"><Addresses /></ProtectedRoute>} />
          <Route path="track-order" element={<GuestLookup />} />
          <Route path="guest-order" element={<Navigate to="/track-order" replace />} />
          <Route path="reviews" element={<ProtectedRoute role="customer"><ReviewHistory /></ProtectedRoute>} />
          <Route path="payment/pending" element={<PaymentPending />} />
          <Route path="payment/success" element={<PaymentSuccess />} />
          <Route path="payment/failed" element={<PaymentFailed />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route
          path="/admin"
          element={
            <ProtectedRoute admin>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="products/new" element={<ProductCreate />} />
          <Route path="products/:id/edit" element={<ProductEdit />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="orders/:id" element={<AdminOrderDetails />} />
          <Route path="customers" element={<AdminCustomers />} />
          <Route path="customers/:id" element={<AdminCustomerDetails />} />
          <Route path="inventory" element={<AdminInventory />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="reviews" element={<AdminReviews />} />
          <Route path="coupons" element={<AdminCoupons />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </RoleRouteBoundary>
  )
}
