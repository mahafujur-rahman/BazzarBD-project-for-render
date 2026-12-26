import {
  changePassword,
  forgotPassword,
  getCurrentUser,
  login,
  logout,
  refresh,
  register,
  resetPassword,
  resendPasswordResetOtp,
  updateProfile,
  updateAvatar,
  verifyPasswordResetOtp,
  verifyEmail,
  resendEmailVerification,
  resendMyEmailVerification,
} from '../services/authService.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ApiResponse } from '../utils/ApiResponse.js'
import { env } from '../config/env.js'
import { createCsrfToken } from '../middleware/csrf.js'
import { uploadProfileAvatar } from '../services/uploadService.js'

function cookieOptions(path) {
  return {
    httpOnly: path !== 'csrf',
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    domain: env.cookieDomain,
    path,
  }
}

function setRefreshCookie(res, token) {
  res.cookie('refreshToken', token, {
    ...cookieOptions(env.cookiePath),
    maxAge: env.refreshDays * 24 * 60 * 60 * 1000,
  })
}

function setCsrfCookie(res) {
  res.cookie('csrfToken', createCsrfToken(), {
    ...cookieOptions('csrf'),
    maxAge: env.refreshDays * 24 * 60 * 60 * 1000,
    path: env.csrfCookiePath,
  })
}

export function setAuthCookies(res, result) {
  setRefreshCookie(res, result.refreshToken)
  setCsrfCookie(res)
}

export const registerController = asyncHandler(async (req, res) => {
  const result = await register(req.body)
  return ApiResponse.send(
    res,
    {
      user: result.user,
      verificationEmailSent: result.verificationEmailSent,
      resendAfterSeconds: result.resendAfterSeconds,
    },
    result.verificationEmailSent
      ? 'Registration successful. A verification code has been sent.'
      : 'Registration successful. The verification code could not be sent; you can request another code from the verification page.',
    201,
  )
})

export const loginController = asyncHandler(async (req, res) => {
  const result = await login(req.body)
  setAuthCookies(res, result)
  return ApiResponse.send(
    res,
    { accessToken: result.accessToken, user: result.user },
    'Login successful',
  )
})

export const refreshController = asyncHandler(async (req, res) => {
  const result = await refresh(req.cookies.refreshToken)
  setAuthCookies(res, result)
  return ApiResponse.send(
    res,
    { accessToken: result.accessToken, user: result.user },
    'Session refreshed',
  )
})

export const logoutController = asyncHandler(async (req, res) => {
  await logout(req.cookies.refreshToken)
  res.clearCookie('refreshToken', {
    ...cookieOptions(env.cookiePath),
    maxAge: undefined,
  })
  res.clearCookie('csrfToken', {
    ...cookieOptions('csrf'),
    path: env.csrfCookiePath,
    maxAge: undefined,
  })
  return ApiResponse.send(res, null, 'Logout successful')
})

export const meController = asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req.user.id)
  return ApiResponse.send(res, user, 'Current user')
})

export const updateProfileController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await updateProfile(req.user.id, req.body),
    'Profile updated',
  ),
)

export const uploadProfileAvatarController = asyncHandler(async (req, res) => {
  const image = await uploadProfileAvatar(req.user.id, req.files?.[0])
  const user = await updateAvatar(req.user.id, image.url)
  return ApiResponse.send(res, user, 'Profile photo updated')
})

export const forgotPasswordController = asyncHandler(async (req, res) => {
  const result = await forgotPassword(req.body)
  return ApiResponse.send(
    res,
    null,
    result.message,
  )
})

export const resendPasswordResetOtpController = asyncHandler(async (req, res) => {
  const result = await resendPasswordResetOtp(req.body)
  return ApiResponse.send(res, null, result.message)
})

export const verifyPasswordResetOtpController = asyncHandler(async (req, res) => {
  const result = await verifyPasswordResetOtp(req.body)
  return ApiResponse.send(
    res,
    result,
    'Verification code accepted',
  )
})

export const resetPasswordController = asyncHandler(async (req, res) => {
  await resetPassword(req.body)
  return ApiResponse.send(res, null, 'Password reset successful')
})

export const changePasswordController = asyncHandler(async (req, res) => {
  await changePassword({
    userId: req.user.id,
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
  })
  return ApiResponse.send(res, null, 'Password changed successfully')
})

export const verifyEmailController = asyncHandler(async (req, res) => {
  const result = await verifyEmail(req.body)
  setAuthCookies(res, result)
  return ApiResponse.send(
    res,
    { accessToken: result.accessToken, user: result.user },
    'Email verified successfully',
  )
})

export const resendEmailVerificationController = asyncHandler(async (req, res) => {
  const result = await resendEmailVerification(req.body)
  return ApiResponse.send(
    res,
    { resendAfterSeconds: result.resendAfterSeconds },
    result.message,
  )
})

export const resendMyEmailVerificationController = asyncHandler(async (req, res) => {
  const result = await resendMyEmailVerification(req.user.id)
  return ApiResponse.send(
    res,
    result,
    result.alreadyVerified
      ? 'Your email address is already verified'
      : 'Verification email sent',
  )
})
