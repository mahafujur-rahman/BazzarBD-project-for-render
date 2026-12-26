import { Router } from 'express'
import { body } from 'express-validator'
import {
  changePasswordController,
  forgotPasswordController,
  loginController,
  logoutController,
  meController,
  refreshController,
  registerController,
  resetPasswordController,
  resendPasswordResetOtpController,
  updateProfileController,
  uploadProfileAvatarController,
  verifyEmailController,
  verifyPasswordResetOtpController,
  resendEmailVerificationController,
  resendMyEmailVerificationController,
} from '../controllers/authController.js'
import { authenticate } from '../middleware/auth.js'
import { validateRequest } from '../middleware/validateRequest.js'
import {
  requireCsrf,
  requireTrustedOrigin,
} from '../middleware/csrf.js'
import { createAuthRateLimiter } from '../middleware/rateLimiter.js'
import { normalizeBangladeshPhone } from '../utils/phone.js'
import { profileAvatarUpload } from '../middleware/upload.js'

const router = Router()

const strongPassword = body('password')
  .isString()
  .isStrongPassword({
    minLength: 8,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 0,
  })

const newStrongPassword = body('newPassword')
  .isString()
  .isStrongPassword({
    minLength: 8,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 0,
  })

function validatePhone(value) {
  normalizeBangladeshPhone(value)
  return true
}

function normalizeEmail(value) {
  return value.trim().toLowerCase()
}

router.post(
  '/register',
  createAuthRateLimiter({ limit: 10 }),
  [
    body('name').trim().isLength({ min: 2 }),
    body('email').trim().isEmail().customSanitizer(normalizeEmail),
    body('phone')
      .isString()
      .trim()
      .notEmpty()
      .withMessage('Phone is required')
      .custom(validatePhone),
    strongPassword,
    body('role').not().exists(),
    body().custom((payload) => {
      if (!payload.email) {
        throw new Error('Email is required')
      }
      return true
    }),
  ],
  validateRequest,
  registerController,
)

router.post(
  '/login',
  createAuthRateLimiter({ limit: 20 }),
  [
    body('identifier').optional().isString(),
    body('email').optional().trim().isEmail().customSanitizer(normalizeEmail),
    body('phone').optional().isString().custom(validatePhone),
    body('password').isString(),
    body().custom((payload) => {
      if (!payload.identifier && !payload.email && !payload.phone) {
        throw new Error('Email or phone is required')
      }
      return true
    }),
  ],
  validateRequest,
  loginController,
)

router.post(
  '/refresh',
  requireTrustedOrigin,
  requireCsrf,
  refreshController,
)

router.post(
  '/logout',
  requireTrustedOrigin,
  requireCsrf,
  logoutController,
)

router.get('/me', authenticate, meController)
router.post(
  '/me/avatar',
  authenticate,
  profileAvatarUpload,
  uploadProfileAvatarController,
)
router.patch(
  '/me',
  authenticate,
  [
    body('name').optional().trim().isLength({ min: 2 }),
    body('email').optional().trim().isEmail().customSanitizer(normalizeEmail),
    body('phone').optional().isString().custom(validatePhone),
  ],
  validateRequest,
  updateProfileController,
)

router.post(
  '/forgot-password',
  createAuthRateLimiter({ limit: 5 }),
  [body('email').trim().isEmail().customSanitizer(normalizeEmail)],
  validateRequest,
  forgotPasswordController,
)

router.post(
  '/resend-password-reset-otp',
  createAuthRateLimiter({ limit: 5 }),
  [body('email').trim().isEmail().customSanitizer(normalizeEmail)],
  validateRequest,
  resendPasswordResetOtpController,
)

router.post(
  '/verify-password-reset-otp',
  createAuthRateLimiter({ limit: 10 }),
  [
    body('email').trim().isEmail().customSanitizer(normalizeEmail),
    body('code').isString().matches(/^\d{6}$/),
  ],
  validateRequest,
  verifyPasswordResetOtpController,
)

router.post(
  '/reset-password',
  createAuthRateLimiter({ limit: 10 }),
  [
    body('resetAuthorization').isString().matches(/^[a-f\d]{64}$/i),
    newStrongPassword,
  ],
  validateRequest,
  resetPasswordController,
)

router.post(
  '/verify-email',
  createAuthRateLimiter({ limit: 5 }),
  [
    body('email').trim().isEmail().customSanitizer(normalizeEmail),
    body('code').isString().matches(/^\d{6}$/),
  ],
  validateRequest,
  verifyEmailController,
)

router.post(
  '/resend-email-verification',
  createAuthRateLimiter({ limit: 5 }),
  [body('email').trim().isEmail().customSanitizer(normalizeEmail)],
  validateRequest,
  resendEmailVerificationController,
)

router.post(
  '/me/email-verification/resend',
  authenticate,
  createAuthRateLimiter({ limit: 5 }),
  resendMyEmailVerificationController,
)

router.patch(
  '/change-password',
  authenticate,
  [
    body('currentPassword').isString(),
    newStrongPassword,
  ],
  validateRequest,
  changePasswordController,
)

export default router
