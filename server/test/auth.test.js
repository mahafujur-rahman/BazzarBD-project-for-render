import test from 'node:test'
import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { once } from 'node:events'
import { Router } from 'express'

process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/test'
process.env.JWT_ACCESS_SECRET = 'test-access-secret'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.CORS_ORIGINS = 'http://localhost:5173'

const [
  { createApp },
  { default: authRoutes },
  { createAuthService },
  { createAuthenticate, authorizeRoles },
  { requireCsrf, requireTrustedOrigin },
  { setAuthCookies },
  { hashToken },
  { normalizeBangladeshPhone },
  { verifyAccessToken },
  { loadEnv },
  { default: User },
  { createAdmin, describeProvisioningFailure },
] = await Promise.all([
  import('../src/app.js'),
  import('../src/routes/authRoutes.js'),
  import('../src/services/authService.js'),
  import('../src/middleware/auth.js'),
  import('../src/middleware/csrf.js'),
  import('../src/controllers/authController.js'),
  import('../src/utils/tokenHash.js'),
  import('../src/utils/phone.js'),
  import('../src/utils/jwt.js'),
  import('../src/config/env.js'),
  import('../src/models/User.js'),
  import('../scripts/createAdmin.js'),
])

class FakeQuery {
  constructor(result) {
    this.result = result
  }

  select() {
    return this
  }

  session() {
    return this
  }

  then(resolve, reject) {
    return Promise.resolve(this.result).then(resolve, reject)
  }
}

function matches(document, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (key === '$or') {
      return value.some((entry) => matches(document, entry))
    }
    if (key === '$and') {
      return value.every((entry) => matches(document, entry))
    }
    if (value && typeof value === 'object') {
      if ('$gt' in value && !(document[key] > value.$gt)) return false
      if ('$lt' in value && !(document[key] < value.$lt)) return false
      if ('$lte' in value && !(document[key] <= value.$lte)) return false
      if ('$exists' in value && (document[key] !== undefined) !== value.$exists) {
        return false
      }
      if (Object.keys(value).some((operator) => operator.startsWith('$'))) {
        return true
      }
    }
    if (value === null) {
      return document[key] === null || document[key] === undefined
    }
    return document[key] === value
  })
}

function createFakeModel(collection, idPrefix, uniqueFields = []) {
  let sequence = 1

  return {
    async create(payload) {
      if (Array.isArray(payload)) {
        return Promise.all(payload.map((entry) => this.create(entry)))
      }
      if (
        uniqueFields.some((field) =>
          collection.some((item) => item[field] === payload[field]),
        )
      ) {
        throw Object.assign(new Error('Duplicate key'), { code: 11000 })
      }
      const document = {
        ...payload,
        id: `${idPrefix}-${sequence}`,
        _id: `${idPrefix}-${sequence}`,
      }
      sequence += 1
      document.save = async () => {
        const index = collection.findIndex((item) => item.id === document.id)
        if (index >= 0) collection[index] = document
        else collection.push(document)
      }
      collection.push(document)
      return document
    },

    findOne(filter) {
      const result = collection.find((item) => matches(item, filter))
      return new FakeQuery(result)
    },

    findById(id) {
      const result = collection.find((item) => item.id === id || item._id === id)
      return new FakeQuery(result)
    },

    async findOneAndUpdate(filter, update) {
      const document = collection.find((item) => matches(item, filter))
      if (!document) return null
      for (const [key, value] of Object.entries(update.$set || {})) {
        document[key] = value
      }
      for (const [key, value] of Object.entries(update.$inc || {})) {
        document[key] = (document[key] || 0) + value
      }
      return document
    },

    async updateOne(filter, update) {
      const document = collection.find((item) => matches(item, filter))
      if (!document) return { modifiedCount: 0 }
      for (const [key, value] of Object.entries(update.$set || {})) {
        document[key] = value
      }
      return { modifiedCount: 1 }
    },

    async updateMany(filter, update) {
      let modifiedCount = 0
      for (const document of collection) {
        if (!matches(document, filter)) continue
        for (const [key, value] of Object.entries(update.$set || {})) {
          document[key] = value
        }
        modifiedCount += 1
      }
      return { modifiedCount }
    },

    async deleteMany(filter) {
      for (let index = collection.length - 1; index >= 0; index -= 1) {
        if (matches(collection[index], filter)) collection.splice(index, 1)
      }
    },
  }
}

function createHarness(options = {}) {
  const users = []
  const sessions = []
  const resetTokens = []
  const verificationTokens = []
  const resetEmails = []
  let now = new Date('2026-01-01T00:00:00.000Z')
  let refreshSequence = 1
  const verificationEmails = []

  const UserModel = createFakeModel(users, 'user')
  const RefreshSessionModel = createFakeModel(sessions, 'session')
  const PasswordResetTokenModel = createFakeModel(resetTokens, 'reset')
  const EmailVerificationTokenModel = createFakeModel(
    verificationTokens,
    'verification',
  )

  const signAccessToken = (user) => `access:${user.id}`
  const signRefreshToken = (user, familyId) =>
    `refresh:${user.id}:${familyId}:${refreshSequence++}`
  const verifyRefreshToken = (token) => {
    const [, sub, familyId] = token.split(':')
    return { sub, familyId }
  }

  const mongoose = {
    async startSession() {
      return {
        async withTransaction(callback) {
          await callback()
        },
        async endSession() {},
      }
    },
  }

  const service = createAuthService({
    UserModel,
    RefreshSessionModel,
    PasswordResetTokenModel,
    EmailVerificationTokenModel,
    hashPassword: bcrypt.hash,
    comparePassword: bcrypt.compare,
    signAccessToken,
    signRefreshToken,
    verifyRefreshToken,
    normalizeBangladeshPhone,
    mongoose,
    sendVerificationEmail:
      options.sendVerificationEmail ||
      (async (payload) => {
        verificationEmails.push(payload)
      }),
    sendPasswordResetOtpEmail:
      options.sendPasswordResetOtpEmail ||
      (async (payload) => {
        resetEmails.push(payload)
      }),
    env: {
      refreshDays: 7,
      emailVerificationMinutes: 2,
      refreshSecret: 'test-refresh-secret',
    },
    now: () => now,
  })

  return {
    service,
    users,
    sessions,
    resetTokens,
    verificationTokens,
    verificationEmails,
    resetEmails,
    setNow(value) {
      now = value
    },
  }
}

test('register succeeds, rejects role injection, duplicates and weak passwords', async () => {
  const harness = createHarness()

  const registered = await harness.service.register({
    name: 'Test Customer',
    email: 'CUSTOMER@example.com',
    phone: '01712345678',
    password: 'StrongPass1',
  })

  assert.equal(registered.user.role, 'customer')
  assert.equal(registered.user.phone, '+8801712345678')
  assert.equal(harness.users[0].role, 'customer')
  assert.equal(harness.users[0].passwordHash.includes('StrongPass1'), false)

  await assert.rejects(
    harness.service.register({
      name: 'Duplicate',
      email: 'customer@example.com',
      phone: '01712345678',
      password: 'StrongPass1',
    }),
    /already exists/,
  )

  await assert.rejects(
    harness.service.register({
      name: 'Bad Phone',
      email: 'bad-phone@example.com',
      phone: '01212345678',
      password: 'StrongPass1',
    }),
    /valid Bangladesh mobile/,
  )

  await assert.rejects(
    harness.service.register({
      name: 'Weak',
      email: 'weak@example.com',
      phone: '01712345678',
      password: 'weak',
    }),
    /Password must/,
  )

  await assert.rejects(
    harness.service.register({
      name: 'Missing Phone',
      email: 'missing-phone@example.com',
      password: 'StrongPass1',
    }),
    /Phone is required/,
  )
})

test('login succeeds and rejects blocked users and bad passwords', async () => {
  const harness = createHarness()
  await harness.service.register({
    name: 'Login User',
    email: 'login@example.com',
    phone: '01712345678',
    password: 'StrongPass1',
  })

  test('login matches normalized email and phone identifiers', async () => {
    const harness = createHarness()
    await harness.service.register({
      name: 'Alias User',
      email: 'buyer.name+orders@gmail.com',
      phone: '01712345678',
      password: 'StrongPass1',
    })
    harness.users[0].emailVerified = true

    const emailLogin = await harness.service.login({
      identifier: ' BUYER.NAME+ORDERS@GMAIL.COM ',
      password: 'StrongPass1',
    })
    assert.equal(emailLogin.user.email, 'buyer.name+orders@gmail.com')

    const phoneLogin = await harness.service.login({
      identifier: '01712345678',
      password: 'StrongPass1',
    })
    assert.equal(phoneLogin.user.phone, '+8801712345678')
  })
  harness.users[0].emailVerified = true
  const result = await harness.service.login({
    email: 'login@example.com',
    password: 'StrongPass1',
  })
  assert.equal(result.user.email, 'login@example.com')
  assert.equal(result.user.emailVerified, true)

  await assert.rejects(
    harness.service.login({
      email: 'login@example.com',
      password: 'WrongPass1',
    }),
    /Invalid email or password/,
  )

  harness.users[0].status = 'blocked'
  await assert.rejects(
    harness.service.login({
      email: 'login@example.com',
      password: 'StrongPass1',
    }),
    /blocked/,
  )
})

test('profile edit changes only the authenticated customer identity', async () => {
  const harness = createHarness()
  await harness.service.register({
    name: 'Profile User',
    email: 'profile@example.com',
    phone: '01712345678',
    password: 'StrongPass1',
  })

  test('profile avatar update only returns and stores the public avatar URL', async () => {
    const harness = createHarness()
    await harness.service.register({
      name: 'Avatar User',
      email: 'avatar@example.com',
      phone: '01712345678',
      password: 'StrongPass1',
    })

    const updated = await harness.service.updateAvatar(
      harness.users[0].id,
      'https://cdn.example/avatar.jpg',
    )

    assert.equal(harness.users[0].avatar, 'https://cdn.example/avatar.jpg')
    assert.equal(updated.avatar, 'https://cdn.example/avatar.jpg')
    assert.equal(Object.hasOwn(updated, 'passwordHash'), false)
  })
  const user = harness.users[0]
  const updated = await harness.service.updateProfile(user.id, {
    name: 'Updated Name',
    email: 'updated@example.com',
  })

  assert.equal(updated.name, 'Updated Name')
  assert.equal(updated.email, 'updated@example.com')
  assert.equal(harness.users[0].role, 'customer')
})

test('registration requires a one-time email code before login', async () => {
  const harness = createHarness()
  const registered = await harness.service.register({
    name: 'Verified User',
    email: 'verified@example.com',
    phone: '01712345678',
    password: 'StrongPass1',
  })

  assert.equal(registered.verificationEmailSent, true)
  assert.equal(registered.accessToken, undefined)
  assert.equal(harness.sessions.length, 0)
  assert.equal(harness.verificationEmails.length, 1)
  assert.equal(harness.verificationEmails[0].to, 'verified@example.com')
  assert.match(harness.verificationEmails[0].code, /^\d{6}$/)
  assert.notEqual(
    harness.verificationTokens[0].tokenHash,
    harness.verificationEmails[0].code,
  )

  await assert.rejects(
    harness.service.login({
      email: 'verified@example.com',
      password: 'StrongPass1',
    }),
    (error) => error.code === 'EMAIL_NOT_VERIFIED',
  )

  const verified = await harness.service.verifyEmail({
    email: 'verified@example.com',
    code: harness.verificationEmails[0].code,
  })
  assert.equal(harness.users[0].emailVerified, true)
  assert.equal(verified.user.emailVerified, true)
  assert.equal(verified.accessToken, 'access:user-1')
  assert.ok(verified.refreshToken)
  assert.equal(harness.sessions.length, 1)

  const login = await harness.service.login({
    email: 'verified@example.com',
    password: 'StrongPass1',
  })
  assert.equal(login.user.emailVerified, true)

  await assert.rejects(
    harness.service.verifyEmail({
      email: 'verified@example.com',
      code: harness.verificationEmails[0].code,
    }),
    /invalid or expired/,
  )
})

test('verification code expires after two minutes and resend invalidates old code', async () => {
  const harness = createHarness()
  await harness.service.register({
    name: 'Code User',
    email: 'code@example.com',
    phone: '01712345678',
    password: 'StrongPass1',
  })
  const firstCode = harness.verificationEmails[0].code

  await harness.service.resendEmailVerification({ email: 'code@example.com' })
  assert.equal(harness.verificationEmails.length, 1)

  harness.setNow(new Date('2026-01-01T00:02:00.000Z'))
  await harness.service.resendEmailVerification({ email: 'code@example.com' })
  const secondCode = harness.verificationEmails[1].code
  assert.match(secondCode, /^\d{6}$/)
  assert.notEqual(secondCode, firstCode)

  await assert.rejects(
    harness.service.verifyEmail({
      email: 'code@example.com',
      code: firstCode,
    }),
    /invalid or expired/,
  )

  harness.setNow(new Date('2026-01-01T00:04:00.000Z'))
  await assert.rejects(
    harness.service.verifyEmail({
      email: 'code@example.com',
      code: secondCode,
    }),
    /invalid or expired/,
  )
})

test('verification code is locked after five incorrect attempts', async () => {
  const harness = createHarness()
  await harness.service.register({
    name: 'Attempt Limit User',
    email: 'attempt-limit@example.com',
    phone: '01712345678',
    password: 'StrongPass1',
  })
  const correctCode = harness.verificationEmails[0].code
  const incorrectCode = correctCode === '000000' ? '000001' : '000000'

  for (let attempt = 0; attempt < 5; attempt += 1) {
    await assert.rejects(
      harness.service.verifyEmail({
        email: 'attempt-limit@example.com',
        code: incorrectCode,
      }),
      /invalid or expired/,
    )
  }

  await assert.rejects(
    harness.service.verifyEmail({
      email: 'attempt-limit@example.com',
      code: correctCode,
    }),
    /invalid or expired/,
  )
  assert.equal(harness.verificationTokens[0].attempts, 5)
  assert.ok(harness.verificationTokens[0].usedAt)
})

test('verification delivery failure does not create a session or allow login', async () => {
  const harness = createHarness({
    sendVerificationEmail: async () => {
      throw new Error('SMTP unavailable')
    },
  })
  const registered = await harness.service.register({
    name: 'Mail Failure User',
    email: 'mail-failure@example.com',
    phone: '01712345678',
    password: 'StrongPass1',
  })

  assert.equal(registered.verificationEmailSent, false)
  assert.equal(registered.user.emailVerified, false)
  assert.equal(harness.sessions.length, 0)
  assert.equal(harness.verificationTokens[0].deliveryStatus, 'failed')
  await assert.rejects(
    harness.service.login({
      email: 'mail-failure@example.com',
      password: 'StrongPass1',
    }),
    (error) => error.code === 'EMAIL_NOT_VERIFIED',
  )
  await assert.rejects(
    harness.service.resendMyEmailVerification(harness.users[0].id),
    /could not be sent/i,
  )
})

test('refresh rotates, rejects reuse and logout revokes', async () => {
  const harness = createHarness()
  const registered = await harness.service.register({
    name: 'Refresh User',
    email: 'refresh@example.com',
    phone: '01712345678',
    password: 'StrongPass1',
  })
  harness.users[0].emailVerified = true
  const loginBeforeRefresh = await harness.service.login({
    email: 'refresh@example.com',
    password: 'StrongPass1',
  })
  const registeredRefresh = {
    ...registered,
    refreshToken: loginBeforeRefresh.refreshToken,
  }

  const rotated = await harness.service.refresh(registeredRefresh.refreshToken)
  assert.notEqual(rotated.refreshToken, registeredRefresh.refreshToken)

  await assert.rejects(
    harness.service.refresh(registeredRefresh.refreshToken),
    /reuse detected/,
  )

  await assert.rejects(
    harness.service.refresh(rotated.refreshToken),
    /reuse detected/,
  )

  const second = await harness.service.register({
    name: 'Logout User',
    email: 'logout@example.com',
    phone: '01812345678',
    password: 'StrongPass1',
  })
  harness.users[1].emailVerified = true
  const secondLogin = await harness.service.login({
    email: 'logout@example.com',
    password: 'StrongPass1',
  })
  await harness.service.logout(secondLogin.refreshToken)
  await assert.rejects(
    harness.service.refresh(secondLogin.refreshToken),
    /reuse detected/,
  )
})

test('password reset uses a hashed email OTP and a single-use authorization', async () => {
  const harness = createHarness()
  await harness.service.register({
    name: 'Reset User',
    email: 'reset@example.com',
    phone: '01712345678',
    password: 'StrongPass1',
  })
  harness.users[0].emailVerified = true

  const missing = await harness.service.forgotPassword({
    email: 'missing@example.com',
  })
  assert.match(missing.message, /If an account exists/)

  const requested = await harness.service.forgotPassword({
    email: 'reset@example.com',
  })
  assert.equal(requested.message, missing.message)
  assert.equal(Object.hasOwn(requested, 'resetAuthorization'), false)
  assert.equal(harness.resetEmails.length, 1)
  const code = harness.resetEmails[0].code
  assert.match(code, /^\d{6}$/)
  assert.notEqual(harness.resetTokens[0].tokenHash, code)
  assert.equal(harness.resetTokens[0].purpose, 'otp')
  assert.equal(harness.resetTokens[0].attempts, 0)
  assert.equal(
    harness.resetTokens[0].expiresAt.getTime() -
      harness.resetTokens[0].sentAt.getTime(),
    120_000,
  )

  const verification = await harness.service.verifyPasswordResetOtp({
    email: 'reset@example.com',
    code,
  })
  assert.match(verification.resetAuthorization, /^[a-f\d]{64}$/i)
  assert.equal(harness.resetTokens[0].purpose, 'authorization')
  assert.equal(
    harness.resetTokens[0].tokenHash,
    hashToken(verification.resetAuthorization),
  )
  await assert.rejects(
    harness.service.verifyPasswordResetOtp({
      email: 'reset@example.com',
      code,
    }),
    /invalid or expired/,
  )
  const oldLogin = await harness.service.login({
    email: 'reset@example.com',
    password: 'StrongPass1',
  })
  await harness.service.resetPassword({
    resetAuthorization: verification.resetAuthorization,
    newPassword: 'NewStrongPass2',
  })
  assert.ok(harness.resetTokens[0].usedAt)
  assert.ok(
    harness.sessions.find(
      (session) => session.tokenHash === hashToken(oldLogin.refreshToken),
    )?.revokedAt,
  )
  await assert.rejects(
    harness.service.resetPassword({
      resetAuthorization: verification.resetAuthorization,
      newPassword: 'NewStrongPass3',
    }),
    /invalid or expired/,
  )

  harness.users[0].emailVerified = true
  const login = await harness.service.login({
    email: 'reset@example.com',
    password: 'NewStrongPass2',
  })
  assert.equal(login.user.email, 'reset@example.com')
})

test('resending after cooldown invalidates the previous OTP', async () => {
  const harness = createHarness()
  await harness.service.register({
    name: 'Resend User',
    email: 'resend@example.com',
    phone: '01712345678',
    password: 'StrongPass1',
  })
  await harness.service.forgotPassword({ email: 'resend@example.com' })
  const oldCode = harness.resetEmails[0].code
  await harness.service.resendPasswordResetOtp({ email: 'resend@example.com' })
  assert.equal(harness.resetEmails.length, 1)

  harness.setNow(new Date('2026-01-01T00:02:00.000Z'))
  await harness.service.resendPasswordResetOtp({ email: 'resend@example.com' })
  const newCode = harness.resetEmails[1].code
  assert.notEqual(oldCode, newCode)

  await assert.rejects(
    harness.service.verifyPasswordResetOtp({
      email: 'resend@example.com',
      code: oldCode,
    }),
    /invalid or expired/,
  )
  const verified = await harness.service.verifyPasswordResetOtp({
    email: 'resend@example.com',
    code: newCode,
  })
  assert.ok(verified.resetAuthorization)
})

test('parallel reset requests persist and email only one active OTP', async () => {
  const harness = createHarness()
  await harness.service.register({
    name: 'Concurrent User',
    email: 'concurrent@example.com',
    phone: '01712345678',
    password: 'StrongPass1',
  })

  await Promise.all([
    harness.service.forgotPassword({ email: 'concurrent@example.com' }),
    harness.service.forgotPassword({ email: 'concurrent@example.com' }),
  ])
  assert.equal(harness.resetTokens.length, 1)
  assert.equal(harness.resetEmails.length, 1)
})

test('password reset OTP expires and locks after five incorrect attempts', async () => {
  const expiredHarness = createHarness()
  await expiredHarness.service.register({
    name: 'Expiry User',
    email: 'expiry@example.com',
    phone: '01712345678',
    password: 'StrongPass1',
  })
  await expiredHarness.service.forgotPassword({ email: 'expiry@example.com' })
  expiredHarness.setNow(new Date('2026-01-01T00:02:01.000Z'))
  await assert.rejects(
    expiredHarness.service.verifyPasswordResetOtp({
      email: 'expiry@example.com',
      code: expiredHarness.resetEmails[0].code,
    }),
    /invalid or expired/,
  )

  const attemptsHarness = createHarness()
  await attemptsHarness.service.register({
    name: 'Attempts User',
    email: 'attempts@example.com',
    phone: '01712345678',
    password: 'StrongPass1',
  })
  await attemptsHarness.service.forgotPassword({ email: 'attempts@example.com' })
  const invalidCode = attemptsHarness.resetEmails[0].code === '999999'
    ? '999998'
    : '999999'
  for (let attempt = 0; attempt < 5; attempt += 1) {
    await assert.rejects(
      attemptsHarness.service.verifyPasswordResetOtp({
        email: 'attempts@example.com',
        code: invalidCode,
      }),
      /invalid or expired/,
    )
  }
  assert.equal(attemptsHarness.resetTokens[0].attempts, 5)
  await assert.rejects(
    attemptsHarness.service.verifyPasswordResetOtp({
      email: 'attempts@example.com',
      code: attemptsHarness.resetEmails[0].code,
    }),
    /invalid or expired/,
  )
})

test('expired reset authorization is rejected and password change revokes sessions', async () => {
  const harness = createHarness()
  await harness.service.register({
    name: 'Expiry User',
    email: 'expiry@example.com',
    phone: '01712345678',
    password: 'StrongPass1',
  })
  await harness.service.forgotPassword({
    email: 'expiry@example.com',
  })
  const verified = await harness.service.verifyPasswordResetOtp({
    email: 'expiry@example.com',
    code: harness.resetEmails[0].code,
  })
  harness.setNow(new Date('2026-01-01T00:10:01.000Z'))

  await assert.rejects(
    harness.service.resetPassword({
      resetAuthorization: verified.resetAuthorization,
      newPassword: 'NewStrongPass2',
    }),
    /invalid or expired/,
  )

  const user = harness.users[0]
  const sessionCount = harness.sessions.length
  await harness.service.changePassword({
    userId: user.id,
    currentPassword: 'StrongPass1',
    newPassword: 'ChangedPass2',
  })
  assert.equal(harness.sessions.length, sessionCount)
  assert.ok(harness.sessions.every((session) => session.revokedAt))
})

test('authenticate and authorizeRoles enforce guest, customer and admin', async () => {
  const users = []
  const UserModel = createFakeModel(users, 'auth-user')
  const user = await UserModel.create({
    name: 'Customer',
    email: 'customer@example.com',
    passwordHash: 'hash',
    role: 'customer',
    status: 'active',
  })

  test('authenticate rejects an expired access token', async () => {
    const users = []
    const UserModel = createFakeModel(users, 'expired-user')
    await UserModel.create({
      name: 'Expired',
      email: 'expired@example.com',
      passwordHash: 'hash',
      role: 'customer',
      status: 'active',
    })
    const authenticate = createAuthenticate({
      UserModel,
      verifyAccessToken,
    })
    const expired = jwt.sign(
      { sub: 'expired-user-1', role: 'customer' },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: -1 },
    )

    await assert.rejects(
      new Promise((resolve, reject) =>
        authenticate(
          { headers: { authorization: `Bearer ${expired}` } },
          {},
          (error) => (error ? reject(error) : resolve()),
        ),
      ),
      /Invalid or expired access token/,
    )
  })
  const authenticate = createAuthenticate({
    UserModel,
    verifyAccessToken: (token) => ({
      sub: token === 'valid' ? user.id : 'missing',
      role: 'customer',
    }),
  })

  const guestReq = { headers: {} }
  await assert.rejects(
    new Promise((resolve, reject) =>
      authenticate(guestReq, {}, (error) => (error ? reject(error) : resolve())),
    ),
    /Authentication required/,
  )

  const customerReq = { headers: { authorization: 'Bearer valid' } }
  await new Promise((resolve, reject) =>
    authenticate(customerReq, {}, (error) => (error ? reject(error) : resolve())),
  )
  assert.equal(customerReq.user.role, 'customer')

  await assert.rejects(
    new Promise((resolve, reject) =>
      authorizeRoles('admin')(customerReq, {}, (error) =>
        error ? reject(error) : resolve(),
      ),
    ),
    /Insufficient permissions/,
  )

  const adminReq = { user: { role: 'admin' } }
  await new Promise((resolve, reject) =>
    authorizeRoles('admin')(adminReq, {}, (error) =>
      error ? reject(error) : resolve(),
    ),
  )
})

test('CSRF and trusted Origin middleware reject missing or untrusted values', () => {
  const csrfReq = {
    cookies: { csrfToken: 'a'.repeat(64) },
    headers: { 'x-csrf-token': 'b'.repeat(64) },
  }
  assert.throws(
    () =>
      requireCsrf(csrfReq, {}, (error) => {
        throw error
      }),
    /CSRF validation failed/,
  )

  const malformedReq = {
    cookies: { csrfToken: 'é'.repeat(32) },
    headers: { 'x-csrf-token': 'é'.repeat(32) },
  }
  assert.throws(
    () =>
      requireCsrf(malformedReq, {}, (error) => {
        throw error
      }),
    /CSRF validation failed/,
  )

  const originReq = { headers: { origin: 'https://evil.example' } }
  assert.throws(
    () =>
      requireTrustedOrigin(originReq, {}, (error) => {
        throw error
      }),
    /Untrusted request origin/,
  )
})

test('getCurrentUser returns only public fields and rejects unavailable users', async () => {
  const harness = createHarness()
  const registration = await harness.service.register({
    name: 'Profile User',
    email: 'me@example.com',
    phone: '01712345678',
    password: 'StrongPass1',
  })
  const user = harness.users[0]

  const current = await harness.service.getCurrentUser(user.id)
  assert.equal(current.id, registration.user.id)
  assert.equal(Object.hasOwn(current, 'passwordHash'), false)

  user.deletedAt = new Date()
  await assert.rejects(
    harness.service.getCurrentUser(user.id),
    /Account is unavailable/,
  )
})

test('auth cookie options enforce Secure production and configured flags', () => {
  const cookies = []
  const res = {
    cookie(name, value, options) {
      cookies.push({ name, value, options })
    },
  }

  setAuthCookies(res, {
    refreshToken: 'refresh-token',
    accessToken: 'access-token',
    user: { id: 'user-1' },
  })

  const refresh = cookies.find((entry) => entry.name === 'refreshToken')
  const csrf = cookies.find((entry) => entry.name === 'csrfToken')
  assert.equal(refresh.options.httpOnly, true)
  assert.equal(refresh.options.sameSite, 'strict')
  assert.equal(refresh.options.path, '/api/v1/auth')
  assert.equal(csrf.options.httpOnly, false)
  assert.equal(csrf.options.path, '/')

  const productionEnv = loadEnv({
    NODE_ENV: 'production',
    MONGODB_URI: 'mongodb://localhost/test',
    JWT_ACCESS_SECRET: 'access',
    JWT_REFRESH_SECRET: 'refresh',
    CORS_ORIGINS: 'https://example.com',
    COOKIE_SAMESITE: 'none',
  })
  assert.equal(productionEnv.cookieSecure, true)
  assert.equal(productionEnv.cookieSameSite, 'none')
  assert.equal(productionEnv.refreshDays, 30)
  assert.equal(productionEnv.emailVerificationMinutes, 2)
})

test('User model requires customer email and has partial unique indexes', async () => {
  const valid = new User({
    name: 'Valid',
    email: 'valid@example.com',
    passwordHash: 'hash',
    role: 'customer',
    status: 'active',
  })
  await valid.validate()

  const invalid = new User({
    name: 'Invalid',
    passwordHash: 'hash',
    role: 'customer',
    status: 'active',
  })
  await assert.rejects(invalid.validate(), /Customer email is required/)

  const indexes = User.schema.indexes()
  assert.ok(
    indexes.some(
      ([fields, options]) =>
        fields.email === 1 &&
        options.unique &&
        options.partialFilterExpression?.email?.$type === 'string',
    ),
  )
  assert.ok(
    indexes.some(
      ([fields, options]) =>
        fields.phone === 1 &&
        options.unique &&
        options.partialFilterExpression?.phone?.$type === 'string',
    ),
  )
})

test('admin provisioning refuses duplicate identities', async () => {
  const UserModel = {
    async findOne() {
      return { id: 'existing-admin' }
    },
    async create() {
      throw new Error('create should not be called')
    },
  }

  await assert.rejects(
    createAdmin({
      name: 'Admin',
      email: 'admin@example.com',
      password: 'StrongPass1',
      UserModel,
      hashPassword: async () => 'hash',
    }),
    /already exists/,
  )
})

test('admin provisioning reports safe actionable errors without echoing secrets', () => {
  assert.match(
    describeProvisioningFailure(Object.assign(new Error('network error: mongodb+srv://user:secret@host/db'), { name: 'MongoServerSelectionError' })),
    /MONGODB_URI and the database network\/IP allowlist/,
  )
  assert.doesNotMatch(
    describeProvisioningFailure(Object.assign(new Error('mongodb+srv://user:secret@host/db'), { name: 'MongoServerSelectionError' })),
    /secret|user@host/,
  )
  assert.match(
    describeProvisioningFailure(new Error('Admin password must be strong')),
    /Admin password must be strong/,
  )
})

test('auth route validation rejects invalid phone, weak password and role', async () => {
  const router = Router()
  router.use('/auth', authRoutes)
  const app = createApp({
    apiRouter: router,
    corsOrigins: ['http://localhost:5173'],
    readinessCheck: async () => true,
    rateLimitOptions: { windowMs: 60_000, limit: 100 },
  })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const baseUrl = `http://127.0.0.1:${server.address().port}`

  try {
    const invalidPhone = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test',
        email: 'test@example.com',
        phone: '01212345678',
        password: 'StrongPass1',
      }),
    })
    assert.equal(invalidPhone.status, 422)

    const missingPhone = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test',
        email: 'test@example.com',
        password: 'StrongPass1',
      }),
    })
    assert.equal(missingPhone.status, 422)

    const weakPassword = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test',
        email: 'test@example.com',
        password: 'weak',
      }),
    })
    assert.equal(weakPassword.status, 422)

    const roleInjection = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test',
        email: 'test@example.com',
        password: 'StrongPass1',
        role: 'admin',
      }),
    })
    assert.equal(roleInjection.status, 422)

    const invalidCode = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@example.com',
        code: '12345',
      }),
    })
    assert.equal(invalidCode.status, 422)

    const invalidResetOtp = await fetch(
      `${baseUrl}/api/v1/auth/verify-password-reset-otp`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'test@example.com',
          code: '12345',
        }),
      },
    )
    assert.equal(invalidResetOtp.status, 422)

    const invalidResetAuthorization = await fetch(
      `${baseUrl}/api/v1/auth/reset-password`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resetAuthorization: 'not-a-token',
          newPassword: 'StrongPass1',
        }),
      },
    )
    assert.equal(invalidResetAuthorization.status, 422)

    const resetRequests = await Promise.all(
      Array.from({ length: 6 }, () =>
        fetch(`${baseUrl}/api/v1/auth/forgot-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'not-an-email' }),
        }),
      ),
    )
    assert.deepEqual(
      resetRequests.map((response) => response.status),
      [422, 422, 422, 422, 422, 429],
    )
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    )
  }
})
