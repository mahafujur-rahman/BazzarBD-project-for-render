import { Router } from 'express'
import adminRoutes from './adminRoutes.js'
import authRoutes from './authRoutes.js'
import cartRoutes from './cartRoutes.js'
import catalogRoutes from './catalogRoutes.js'
import orderRoutes from './orderRoutes.js'
import paymentRoutes from './paymentRoutes.js'
import wishlistRoutes from './wishlistRoutes.js'
import addressRoutes from './addressRoutes.js'
import checkoutRoutes from './checkoutRoutes.js'
import reviewRoutes from './reviewRoutes.js'
import couponRoutes from './couponRoutes.js'
import superAdminRoutes from './superAdminRoutes.js'

const apiRouter = Router()

apiRouter.use('/auth', authRoutes)
apiRouter.use(catalogRoutes)
apiRouter.use('/cart', cartRoutes)
apiRouter.use('/wishlist', wishlistRoutes)
apiRouter.use('/addresses', addressRoutes)
apiRouter.use('/checkout', checkoutRoutes)
apiRouter.use(reviewRoutes)
apiRouter.use('/coupons', couponRoutes)
apiRouter.use('/orders', orderRoutes)
apiRouter.use('/payments', paymentRoutes)
apiRouter.use('/admin', adminRoutes)
apiRouter.use('/super-admin', superAdminRoutes)

export default apiRouter
