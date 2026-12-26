import crypto from 'crypto'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import RefreshSession from '../models/RefreshSession.js'
import PasswordResetToken from '../models/PasswordResetToken.js'
import EmailVerificationToken from '../models/EmailVerificationToken.js'
import { ApiError } from '../utils/ApiError.js'
import { normalizeBangladeshPhone } from '../utils/phone.js'
import { hashToken } from '../utils/tokenHash.js'
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js'
import { env } from '../config/env.js'
import { emailService } from './emailService.js'

const MAX_VERIFICATION_CODE_ATTEMPTS = 5
const MAX_PASSWORD_RESET_OTP_ATTEMPTS = 5
const PASSWORD_RESET_OTP_TTL_MS = 2 * 60 * 1000
const PASSWORD_RESET_AUTH_TTL_MS = 10 * 60 * 1000
const PASSWORD_RESET_RESEND_COOLDOWN_MS = 2 * 60 * 1000
const PASSWORD_RESET_GENERIC_MESSAGE =
  'If an account exists for this email, a verification code has been sent.'
const INVALID_PASSWORD_RESET_OTP_MESSAGE =
  'The verification code is invalid or expired'
const PASSWORD_RESET_AUTH_SECRET_LENGTH = 64

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email || null,
    phone: user.phone || null,
    role: user.role,
    status: user.status,
    avatar: user.avatar || null,
    addresses: user.addresses || [],
    emailVerified: Boolean(user.emailVerified),
    phoneVerified: Boolean(user.phoneVerified),
    lastLoginAt: user.lastLoginAt || null,
  }
}

function normalizeIdentifier(identifier) {
  const value = String(identifier || '').trim()
  if (!value) throw new ApiError(422, 'Email or phone is required')
  if (value.includes('@')) {
    return { email: value.toLowerCase() }
  }
  return { phone: normalizeBangladeshPhone(value) }
}

function assertUserAllowed(user) {
  if (!user) throw new ApiError(401, 'Invalid email or password')
  if (user.deletedAt) {
    throw new ApiError(403, 'Account is unavailable')
  }
  if (user.status !== 'active') {
    throw new ApiError(403, 'Account is blocked')
  }
}

function validatePasswordStrength(password) {
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    throw new ApiError(
      422,
      'Password must be at least 8 characters and include uppercase, lowercase and a number',
    )
  }
}

function hashVerificationCode(userId, code, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${userId}:${code}`)
    .digest('hex')
}

function hashPasswordResetOtp(userId, code, secret, sentAt) {
  return crypto
    .createHmac('sha256', secret)
    .update(`password-reset:${userId}:${sentAt.getTime()}:${code}`)
    .digest('hex')
}

function hashPasswordResetAuthorization(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function createAuthService(dependencies = {}) {
  const UserModel = dependencies.UserModel || User
  const RefreshSessionModel =
    dependencies.RefreshSessionModel || RefreshSession
  const PasswordResetTokenModel =
    dependencies.PasswordResetTokenModel || PasswordResetToken
  const EmailVerificationTokenModel =
    dependencies.EmailVerificationTokenModel || EmailVerificationToken
  const hashPassword = dependencies.hashPassword || bcrypt.hash
  const comparePassword = dependencies.comparePassword || bcrypt.compare
  const signAccess = dependencies.signAccessToken || signAccessToken
  const signRefresh = dependencies.signRefreshToken || signRefreshToken
  const verifyRefresh = dependencies.verifyRefreshToken || verifyRefreshToken
  const hash = dependencies.hashToken || hashToken
  const normalizePhone =
    dependencies.normalizeBangladeshPhone || normalizeBangladeshPhone
  const mongooseInstance = dependencies.mongoose || mongoose
  const config = dependencies.env || env
  const now = dependencies.now || (() => new Date())
  const sendVerificationEmail =
    dependencies.sendVerificationEmail ||
    emailService.sendVerificationEmail
  const sendPasswordResetOtpEmail =
    dependencies.sendPasswordResetOtpEmail ||
    emailService.sendPasswordResetOtpEmail
  const logger = dependencies.logger || console

  async function issueTokens(user, familyId = crypto.randomUUID()) {
    const accessToken = signAccess(user)
    const refreshToken = signRefresh(user, familyId)
    const expiresAt = new Date(
      now().getTime() + config.refreshDays * 24 * 60 * 60 * 1000,
    )

    await RefreshSessionModel.create({
      user: user.id,
      familyId,
      tokenHash: hash(refreshToken),
      expiresAt,
    })

    return {
      accessToken,
      refreshToken,
      user: publicUser(user),
    }
  }

  async function issueEmailVerification(user) {
    if (!user.email) {
      throw new ApiError(422, 'An email address is required')
    }

    const nowValue = now()
    const expiresAt = new Date(
      nowValue.getTime() + config.emailVerificationMinutes * 60 * 1000,
    )
    const existing = await EmailVerificationTokenModel.findOne({
      user: user.id,
    })
    if (
      existing?.sentAt &&
      existing.deliveryStatus !== 'failed' &&
      nowValue.getTime() - existing.sentAt.getTime() <
        config.emailVerificationMinutes * 60 * 1000
    ) {
      return 'cooldown'
    }

    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')
    await EmailVerificationTokenModel.deleteMany({ user: user.id })
    let verification
    try {
      verification = await EmailVerificationTokenModel.create({
        user: user.id,
        tokenHash: hashVerificationCode(user.id, code, config.refreshSecret),
        expiresAt,
        deliveryStatus: 'pending',
        sentAt: nowValue,
        attempts: 0,
      })
    } catch (error) {
      if (error?.code === 11000) return 'cooldown'
      throw error
    }

    try {
      await sendVerificationEmail({
        to: user.email,
        name: user.name,
        code,
      })
    } catch (error) {
      logger.error('Verification email delivery failed', {
        code: error?.code || 'EMAIL_DELIVERY_FAILED',
        message: String(error?.message || 'Email delivery failed').slice(0, 300),
      })
      await EmailVerificationTokenModel.updateOne(
        { _id: verification.id },
        {
          $set: { deliveryStatus: 'failed' },
          $unset: { sentAt: 1 },
        },
      )
      return 'failed'
    }

    const sentAt = now()
    await EmailVerificationTokenModel.updateOne(
      { _id: verification.id },
      {
        $set: {
          deliveryStatus: 'sent',
          sentAt,
          expiresAt: new Date(
            sentAt.getTime() + config.emailVerificationMinutes * 60 * 1000,
          ),
        },
      },
    )
    return 'sent'
  }

  async function findByIdentifier(identifier, withPassword = false) {
    let query
    try {
      query = normalizeIdentifier(identifier)
    } catch {
      throw new ApiError(401, 'Invalid email or password')
    }

    let mongooseQuery = UserModel.findOne(query)
    if (withPassword) {
      mongooseQuery = mongooseQuery.select('+passwordHash')
    }
    return mongooseQuery
  }

  async function register({ name, email, phone, password }) {
    validatePasswordStrength(password)
    const normalizedEmail = email ? String(email).trim().toLowerCase() : null
    const normalizedPhone = phone ? normalizePhone(phone) : null

    if (!normalizedEmail) {
      throw new ApiError(422, 'Email is required')
    }
    if (!normalizedPhone) {
      throw new ApiError(422, 'Phone is required')
    }

    const identity = {
      $or: [
        ...(normalizedEmail ? [{ email: normalizedEmail }] : []),
        ...(normalizedPhone ? [{ phone: normalizedPhone }] : []),
      ],
    }
    const existing = await UserModel.findOne(identity)
    if (existing) {
      throw new ApiError(409, 'An account already exists with that email or phone')
    }

    const passwordHash = await hashPassword(password, 12)
    let user
    try {
      user = await UserModel.create({
        name,
        email: normalizedEmail,
        phone: normalizedPhone,
        passwordHash,
        role: 'customer',
        status: 'active',
        emailVerified: normalizedEmail ? false : true,
      })
    } catch (error) {
      if (error?.code === 11000) {
        throw new ApiError(
          409,
          'An account already exists with that email or phone',
        )
      }
      throw error
    }

    const verificationEmailSent =
      (await issueEmailVerification(user)) === 'sent'
    return {
      user: publicUser(user),
      verificationEmailSent,
      resendAfterSeconds: verificationEmailSent
        ? config.emailVerificationMinutes * 60
        : 0,
    }
  }

  async function login({ identifier, email, phone, password }) {
    const loginIdentifier = identifier || email || phone
    let user
    try {
      user = await findByIdentifier(loginIdentifier, true)
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 401) {
        throw new ApiError(401, 'Invalid email or password')
      }
      throw error
    }

    assertUserAllowed(user)
    const valid = await comparePassword(password, user.passwordHash)
    if (!valid) {
      throw new ApiError(401, 'Invalid email or password')
    }
    if (user.role === 'customer' && !user.emailVerified) {
      throw new ApiError(
        403,
        'Verify your email address before signing in',
        { code: 'EMAIL_NOT_VERIFIED' },
      )
    }
    user.lastLoginAt = now()
    await user.save()
    return issueTokens(user)
  }

  async function refresh(refreshToken) {
    if (!refreshToken) {
      throw new ApiError(401, 'Invalid or expired refresh token')
    }

    let payload
    try {
      payload = verifyRefresh(refreshToken)
    } catch {
      throw new ApiError(401, 'Invalid or expired refresh token')
    }

    const tokenHash = hash(refreshToken)
    const session = await RefreshSessionModel.findOne({ tokenHash })

    if (!session) {
      throw new ApiError(401, 'Refresh session is no longer valid')
    }

    if (session.revokedAt) {
      await RefreshSessionModel.updateMany(
        { familyId: session.familyId, revokedAt: null },
        { $set: { revokedAt: now() } },
      )
      throw new ApiError(401, 'Refresh token reuse detected')
    }

    if (
      session.expiresAt <= now() ||
      session.familyId !== payload.familyId
    ) {
      throw new ApiError(401, 'Refresh session is no longer valid')
    }

    const user = await UserModel.findById(payload.sub)
    assertUserAllowed(user)
    if (user.role === 'customer' && !user.emailVerified) {
      await RefreshSessionModel.updateMany(
        { familyId: session.familyId, revokedAt: null },
        { $set: { revokedAt: now() } },
      )
      throw new ApiError(
        403,
        'Verify your email address before signing in',
        { code: 'EMAIL_NOT_VERIFIED' },
      )
    }

    const nextRefreshToken = signRefresh(user, session.familyId)
    const nextHash = hash(nextRefreshToken)
    const claimed = await RefreshSessionModel.findOneAndUpdate(
      {
        tokenHash,
        revokedAt: null,
        expiresAt: { $gt: now() },
      },
      {
        $set: {
          revokedAt: now(),
          replacedByHash: nextHash,
        },
      },
      { new: true },
    )

    if (!claimed) {
      const latest = await RefreshSessionModel.findOne({ tokenHash })
      if (latest?.revokedAt) {
        await RefreshSessionModel.updateMany(
          { familyId: latest.familyId, revokedAt: null },
          { $set: { revokedAt: now() } },
        )
        throw new ApiError(401, 'Refresh token reuse detected')
      }
      throw new ApiError(401, 'Refresh session is no longer valid')
    }

    await RefreshSessionModel.create({
      user: user.id,
      familyId: session.familyId,
      tokenHash: nextHash,
      expiresAt: new Date(
        now().getTime() + config.refreshDays * 24 * 60 * 60 * 1000,
      ),
    })

    return {
      accessToken: signAccess(user),
      refreshToken: nextRefreshToken,
      user: publicUser(user),
    }
  }

  async function logout(refreshToken) {
    if (!refreshToken) return
    await RefreshSessionModel.updateOne(
      { tokenHash: hash(refreshToken) },
      { $set: { revokedAt: now() } },
    )
  }

  async function getCurrentUser(userId) {
    const user = await UserModel.findById(userId)
    assertUserAllowed(user)
    return publicUser(user)
  }

  async function updateProfile(userId, payload) {
    const user = await UserModel.findById(userId)
    assertUserAllowed(user)
    if (payload.email) {
      payload.email = String(payload.email).trim().toLowerCase()
    }
    if (payload.phone) {
      payload.phone = normalizePhone(payload.phone)
    }
    const identity = {
      _id: { $ne: user.id },
      $or: [
        ...(payload.email ? [{ email: payload.email }] : []),
        ...(payload.phone ? [{ phone: payload.phone }] : []),
      ],
    }
    if (
      (payload.email || payload.phone) &&
      (await UserModel.findOne(identity))
    ) {
      throw new ApiError(409, 'Email or phone is already in use')
    }

    if (payload.name) user.name = payload.name
    if (payload.email) {
      if (payload.email !== user.email) {
        user.email = payload.email
        user.emailVerified = false
      }
    }
    if (payload.phone) user.phone = payload.phone
    try {
      await user.save()
    } catch (error) {
      if (error?.code === 11000) {
        throw new ApiError(409, 'Email or phone is already in use')
      }
      throw error
    }
    if (payload.email && user.emailVerified === false) {
      await EmailVerificationTokenModel.deleteMany({ user: user.id })
      await issueEmailVerification(user)
    }
    return publicUser(user)
  }

  async function updateAvatar(userId, avatarUrl) {
    const user = await UserModel.findById(userId)
    assertUserAllowed(user)
    if (typeof avatarUrl !== 'string' || !avatarUrl) {
      throw new ApiError(422, 'A valid profile photo is required')
    }
    user.avatar = avatarUrl
    await user.save()
    return publicUser(user)
  }

  async function verifyEmail({ email, code }) {
    const normalizedEmail = email ? String(email).trim().toLowerCase() : ''
    if (!/^\d{6}$/.test(String(code || ''))) {
      throw new ApiError(400, 'Verification code is invalid or expired')
    }
    const candidate = normalizedEmail
      ? await UserModel.findOne({ email: normalizedEmail })
      : null
    if (!candidate || candidate.emailVerified) {
      throw new ApiError(400, 'Verification code is invalid or expired')
    }
    const tokenHash = hashVerificationCode(
      candidate.id,
      code,
      config.refreshSecret,
    )
    const activeVerification = await EmailVerificationTokenModel.findOne({
      user: candidate.id,
      usedAt: null,
      expiresAt: { $gt: now() },
      attempts: { $lt: MAX_VERIFICATION_CODE_ATTEMPTS },
    })
    if (!activeVerification) {
      throw new ApiError(400, 'Verification code is invalid or expired')
    }
    if (activeVerification.tokenHash !== tokenHash) {
      const failedAttempt =
        await EmailVerificationTokenModel.findOneAndUpdate(
          {
            user: candidate.id,
            usedAt: null,
            expiresAt: { $gt: now() },
            attempts: { $lt: MAX_VERIFICATION_CODE_ATTEMPTS },
          },
          { $inc: { attempts: 1 } },
          { new: true },
        )
      if (failedAttempt?.attempts >= MAX_VERIFICATION_CODE_ATTEMPTS) {
        await EmailVerificationTokenModel.updateOne(
          { _id: failedAttempt.id, usedAt: null },
          { $set: { usedAt: now() } },
        )
      }
      throw new ApiError(400, 'Verification code is invalid or expired')
    }
    const session = await mongooseInstance.startSession()
    let verifiedAccount

    try {
      await session.withTransaction(async () => {
        const verification =
          await EmailVerificationTokenModel.findOneAndUpdate(
            {
              user: candidate.id,
              tokenHash,
              usedAt: null,
              expiresAt: { $gt: now() },
              attempts: { $lt: MAX_VERIFICATION_CODE_ATTEMPTS },
            },
            { $set: { usedAt: now() } },
            { new: true, session },
          )

        if (!verification) {
          throw new ApiError(400, 'Verification code is invalid or expired')
        }

        const user = await UserModel.findById(verification.user).session(session)
        if (
          !user ||
          user.email !== normalizedEmail ||
          user.emailVerified
        ) {
          throw new ApiError(400, 'Verification code is invalid or expired')
        }

        await UserModel.updateOne(
          { _id: user.id },
          { $set: { emailVerified: true } },
          { session },
        )
        await EmailVerificationTokenModel.deleteMany(
          { user: user.id, usedAt: null },
          { session },
        )

        user.emailVerified = true
        verifiedAccount = user
      })
    } finally {
      await session.endSession()
    }

    return issueTokens(verifiedAccount)
  }

  async function resendEmailVerification({ email }) {
    const normalizedEmail = email
      ? String(email).trim().toLowerCase()
      : null

    if (!normalizedEmail) {
      throw new ApiError(422, 'Email is required')
    }

    const user = await UserModel.findOne({ email: normalizedEmail })
    if (
      user &&
      !user.deletedAt &&
      user.status === 'active' &&
      !user.emailVerified
    ) {
      await issueEmailVerification(user)
    }

    return {
      message:
        'If an account exists and requires verification, a new code will be sent',
      resendAfterSeconds: config.emailVerificationMinutes * 60,
    }
  }

  async function resendMyEmailVerification(userId) {
    const user = await UserModel.findById(userId)
    assertUserAllowed(user)
    if (!user.email) {
      throw new ApiError(422, 'Add an email address before verifying it')
    }
    if (user.emailVerified) {
      return { alreadyVerified: true }
    }

    const result = await issueEmailVerification(user)
    if (result === 'failed') {
      throw new ApiError(
        503,
        'Verification email could not be sent. Please try again later.',
      )
    }

    return {
      alreadyVerified: false,
      resendAfterSeconds:
        result === 'cooldown' ? config.emailVerificationMinutes * 60 : 0,
    }
  }

  async function requestPasswordResetOtp({ email }) {
    const normalizedEmail = String(email || '').trim().toLowerCase()
    const user = await UserModel.findOne({ email: normalizedEmail })
    if (!user || user.deletedAt || user.status !== 'active') {
      return { message: PASSWORD_RESET_GENERIC_MESSAGE }
    }

    const requestedAt = now()
    const cooldownThreshold = new Date(
      requestedAt.getTime() - PASSWORD_RESET_RESEND_COOLDOWN_MS,
    )
    const session = await mongooseInstance.startSession()
    let code
    let tokenHash
    let activeChallenge = null
    try {
      await session.withTransaction(async () => {
        activeChallenge = null
        code = null
        tokenHash = null
        const claimedUser = await UserModel.findOneAndUpdate(
          {
            _id: user.id,
            status: 'active',
            deletedAt: null,
            $or: [
              { passwordResetOtpSentAt: { $lte: cooldownThreshold } },
              { passwordResetOtpSentAt: { $exists: false } },
            ],
          },
          { $set: { passwordResetOtpSentAt: requestedAt } },
          { new: true, session },
        )
        if (!claimedUser) return

        const previousChallenge = await PasswordResetTokenModel.findOne({
          user: user.id,
          purpose: 'otp',
          usedAt: null,
        }).session(session)
        code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0')
        while (
          previousChallenge?.sentAt &&
          hashPasswordResetOtp(
            user.id,
            code,
            config.refreshSecret,
            previousChallenge.sentAt,
          ) === previousChallenge.tokenHash
        ) {
          code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0')
        }
        tokenHash = hashPasswordResetOtp(
          user.id,
          code,
          config.refreshSecret,
          requestedAt,
        )
        const challenge = {
          tokenHash,
          purpose: 'otp',
          attempts: 0,
          sentAt: requestedAt,
          deliveryStatus: 'pending',
          expiresAt: new Date(requestedAt.getTime() + PASSWORD_RESET_OTP_TTL_MS),
          usedAt: null,
        }
        await PasswordResetTokenModel.updateMany(
          { user: user.id, usedAt: null },
          { $set: { usedAt: requestedAt } },
          { session },
        )
        const [createdChallenge] = await PasswordResetTokenModel.create(
          [{ user: user.id, ...challenge }],
          { session },
        )
        activeChallenge = createdChallenge
      })
    } finally {
      await session.endSession()
    }

    if (!activeChallenge) {
      return { message: PASSWORD_RESET_GENERIC_MESSAGE }
    }

    try {
      await sendPasswordResetOtpEmail({
        to: user.email,
        name: user.name,
        code,
      })
    } catch (error) {
      const deliveryError = String(error?.message || 'Email delivery failed').slice(0, 500)
      logger.error('Password reset OTP email delivery failed', {
        userId: user.id,
        error: deliveryError,
      })
      await PasswordResetTokenModel.updateOne(
        { _id: activeChallenge.id, tokenHash, purpose: 'otp' },
        { $set: { deliveryStatus: 'failed' } },
      )
      return { message: PASSWORD_RESET_GENERIC_MESSAGE }
    }

    await PasswordResetTokenModel.updateOne(
      { _id: activeChallenge.id, tokenHash, purpose: 'otp' },
      { $set: { deliveryStatus: 'sent' } },
    )
    return { message: PASSWORD_RESET_GENERIC_MESSAGE }
  }

  async function forgotPassword(payload) {
    return requestPasswordResetOtp(payload)
  }

  async function resendPasswordResetOtp(payload) {
    return requestPasswordResetOtp(payload)
  }

  async function verifyPasswordResetOtp({ email, code }) {
    const normalizedEmail = String(email || '').trim().toLowerCase()
    const user = await UserModel.findOne({ email: normalizedEmail })
    const currentTime = now()
    if (!user || user.deletedAt || user.status !== 'active') {
      throw new ApiError(400, INVALID_PASSWORD_RESET_OTP_MESSAGE)
    }

    const challenge = await PasswordResetTokenModel.findOne({
      user: user.id,
      purpose: 'otp',
      usedAt: null,
      expiresAt: { $gt: currentTime },
      attempts: { $lt: MAX_PASSWORD_RESET_OTP_ATTEMPTS },
    })
    if (!challenge) {
      throw new ApiError(400, INVALID_PASSWORD_RESET_OTP_MESSAGE)
    }

    const candidateHash = hashPasswordResetOtp(
      user.id,
      code,
      config.refreshSecret,
      challenge.sentAt,
    )
    const matchesCode = crypto.timingSafeEqual(
      Buffer.from(candidateHash, 'hex'),
      Buffer.from(challenge.tokenHash, 'hex'),
    )
    if (!matchesCode) {
      await PasswordResetTokenModel.findOneAndUpdate(
        {
          _id: challenge.id,
          tokenHash: challenge.tokenHash,
          purpose: 'otp',
          usedAt: null,
          expiresAt: { $gt: currentTime },
          attempts: { $lt: MAX_PASSWORD_RESET_OTP_ATTEMPTS },
        },
        { $inc: { attempts: 1 } },
        { new: true },
      )
      throw new ApiError(400, INVALID_PASSWORD_RESET_OTP_MESSAGE)
    }

    const resetAuthorization = crypto.randomBytes(
      PASSWORD_RESET_AUTH_SECRET_LENGTH / 2,
    ).toString('hex')
    const claimed = await PasswordResetTokenModel.findOneAndUpdate(
      {
        _id: challenge.id,
        tokenHash: challenge.tokenHash,
        purpose: 'otp',
        usedAt: null,
        expiresAt: { $gt: currentTime },
        attempts: { $lt: MAX_PASSWORD_RESET_OTP_ATTEMPTS },
      },
      {
        $set: {
          tokenHash: hashPasswordResetAuthorization(resetAuthorization),
          purpose: 'authorization',
          attempts: 0,
          expiresAt: new Date(currentTime.getTime() + PASSWORD_RESET_AUTH_TTL_MS),
        },
      },
      { new: true },
    )
    if (!claimed) {
      throw new ApiError(400, INVALID_PASSWORD_RESET_OTP_MESSAGE)
    }

    return { resetAuthorization }
  }

  async function resetPassword({ resetAuthorization, newPassword }) {
    validatePasswordStrength(newPassword)
    if (
      typeof resetAuthorization !== 'string' ||
      !/^[a-f\d]{64}$/i.test(resetAuthorization)
    ) {
      throw new ApiError(400, 'Reset authorization is invalid or expired')
    }
    const tokenHash = hashPasswordResetAuthorization(resetAuthorization)
    const passwordHash = await hashPassword(newPassword, 12)
    const session = await mongooseInstance.startSession()
    try {
      await session.withTransaction(async () => {
        const currentReset =
          await PasswordResetTokenModel.findOneAndUpdate(
            {
              tokenHash,
              purpose: 'authorization',
              usedAt: null,
              expiresAt: { $gt: now() },
            },
            { $set: { usedAt: now() } },
            { new: true, session },
          )

        if (!currentReset) {
          throw new ApiError(400, 'Reset authorization is invalid or expired')
        }

        const user = await UserModel.findById(currentReset.user)
          .select('+passwordHash')
          .session(session)
        if (!user || user.deletedAt || user.status !== 'active') {
          throw new ApiError(400, 'Reset authorization is invalid or expired')
        }

        await UserModel.updateOne(
          { _id: user.id },
          { $set: { passwordHash } },
          { session },
        )
        await PasswordResetTokenModel.updateMany(
          { user: user.id, usedAt: null },
          { $set: { usedAt: now() } },
          { session },
        )
        await RefreshSessionModel.updateMany(
          { user: user.id, revokedAt: null },
          { $set: { revokedAt: now() } },
          { session },
        )
      })
    } finally {
      await session.endSession()
    }
  }

  async function changePassword({ userId, currentPassword, newPassword }) {
    validatePasswordStrength(newPassword)
    const user = await UserModel.findById(userId).select('+passwordHash')
    assertUserAllowed(user)

    if (!(await comparePassword(currentPassword, user.passwordHash))) {
      throw new ApiError(401, 'Current password is incorrect')
    }

    user.passwordHash = await hashPassword(newPassword, 12)
    await user.save()
    await RefreshSessionModel.updateMany(
      { user: user.id, revokedAt: null },
      { $set: { revokedAt: now() } },
    )
  }

  return {
    register,
    login,
    refresh,
    logout,
    getCurrentUser,
    updateProfile,
    updateAvatar,
    forgotPassword,
    resendPasswordResetOtp,
    verifyPasswordResetOtp,
    resetPassword,
    changePassword,
    verifyEmail,
    resendEmailVerification,
    resendMyEmailVerification,
    publicUser,
  }
}

const authService = createAuthService()

export const register = authService.register
export const login = authService.login
export const refresh = authService.refresh
export const logout = authService.logout
export const getCurrentUser = authService.getCurrentUser
export const updateProfile = authService.updateProfile
export const updateAvatar = authService.updateAvatar
export const forgotPassword = authService.forgotPassword
export const resendPasswordResetOtp = authService.resendPasswordResetOtp
export const verifyPasswordResetOtp = authService.verifyPasswordResetOtp
export const resetPassword = authService.resetPassword
export const changePassword = authService.changePassword
export const verifyEmail = authService.verifyEmail
export const resendEmailVerification = authService.resendEmailVerification
export const resendMyEmailVerification = authService.resendMyEmailVerification
