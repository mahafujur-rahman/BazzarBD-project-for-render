/* global process, fetch */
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
  { createSuperAdminRouter },
  { createSuperAdminService },
  { createSuperAdminAuthenticate },
  { createAuthenticate, authorizeRoles },
  { signSuperAdminToken },
  { createAuthService },
] = await Promise.all([
  import('../src/app.js'),
  import('../src/routes/superAdminRoutes.js'),
  import('../src/services/superAdminService.js'),
  import('../src/middleware/superAdminAuth.js'),
  import('../src/middleware/auth.js'),
  import('../src/utils/superAdminJwt.js'),
  import('../src/services/authService.js'),
])

class FakeQuery {
  constructor(result) {
    this.result = result
  }

  select() {
    return this
  }

  sort() {
    return this
  }

  lean() {
    return Promise.resolve(this.result)
  }

  then(resolve, reject) {
    return Promise.resolve(this.result).then(resolve, reject)
  }
}

function matches(document, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (key === '$or') return value.some((entry) => matches(document, entry))
    if (key === '_id' && value?.$ne) return document._id !== value.$ne
    if (value && typeof value === 'object') {
      if ('$ne' in value && document[key] === value.$ne) return false
      if ('$in' in value && !value.$in.includes(document[key])) return false
    }
    return document[key] === value
  })
}

function createFakeUserModel(collection) {
  let sequence = 1
  return {
    find(filter) {
      return new FakeQuery(collection.filter((item) => matches(item, filter)))
    },
    findOne(filter) {
      return new FakeQuery(collection.find((item) => matches(item, filter)))
    },
    findById(id) {
      return new FakeQuery(collection.find((item) => item._id === id))
    },
    findOneAndUpdate(filter, updates) {
      const document = collection.find((item) => matches(item, filter))
      if (document) Object.assign(document, updates)
      return new FakeQuery(document)
    },
    countDocuments(filter) {
      return Promise.resolve(collection.filter((item) => matches(item, filter)).length)
    },
    async create(payload) {
      const document = {
        ...payload,
        _id: String(sequence).padStart(24, '0'),
        id: String(sequence).padStart(24, '0'),
        createdAt: new Date(),
      }
      sequence += 1
      document.save = async () => document
      collection.push(document)
      return document
    },
    async deleteOne(filter) {
      const index = collection.findIndex((item) => matches(item, filter))
      if (index < 0) return { deletedCount: 0 }
      collection.splice(index, 1)
      return { deletedCount: 1 }
    },
  }
}

function createFakeRefreshSessionModel() {
  return {
    async updateMany() {
      return { modifiedCount: 0 }
    },
  }
}

async function startHttpServer(app) {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return {
    server,
    baseUrl: `http://127.0.0.1:${server.address().port}`,
  }
}

async function closeHttpServer(server) {
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  )
}

test('Super Admin auth isolates access and manages admins with immediate blocking', async () => {
  const collection = []
  const UserModel = createFakeUserModel(collection)
  const RefreshSessionModel = createFakeRefreshSessionModel()
  const superSecret = 'test-super-secret'
  const config = {
    superAdmin: {
      loginCode: '01305154351',
      password: 'dCbPRvYWgK6YaPht',
      jwtSecret: superSecret,
      accessTtl: '1h',
    },
  }
  const service = createSuperAdminService({
    UserModel,
    RefreshSessionModel,
    env: config,
    signToken: () => signSuperAdminToken(superSecret, '1h'),
  })

  test('existing customer and admin auth login behavior remains available', async () => {
    const customerPassword = await bcrypt.hash('CustomerPass1', 12)
    const adminPassword = await bcrypt.hash('AdminPass1', 12)
    const users = [
      {
        id: 'customer-1',
        _id: 'customer-1',
        name: 'Customer',
        email: 'customer@example.com',
        phone: '01711111111',
        passwordHash: customerPassword,
        role: 'customer',
        status: 'active',
        emailVerified: true,
        save: async () => {},
      },
      {
        id: 'admin-1',
        _id: 'admin-1',
        name: 'Admin',
        email: 'admin-auth@example.com',
        phone: '01811111111',
        passwordHash: adminPassword,
        role: 'admin',
        status: 'active',
        emailVerified: false,
        save: async () => {},
      },
    ]
    const authService = createAuthService({
      UserModel: createFakeUserModel(users),
      RefreshSessionModel: { create: async () => ({}) },
      signAccessToken: (user) => `access-${user.role}`,
      signRefreshToken: (user) => `refresh-${user.role}`,
      verifyRefreshToken: () => ({}),
      hashToken: () => 'hash',
      env: {
        refreshDays: 30,
        emailVerificationMinutes: 2,
        refreshSecret: 'test-refresh-secret',
      },
    })

    const customer = await authService.login({
      email: 'customer@example.com',
      password: 'CustomerPass1',
    })
    const admin = await authService.login({
      email: 'admin-auth@example.com',
      password: 'AdminPass1',
    })

    assert.equal(customer.user.role, 'customer')
    assert.equal(admin.user.role, 'admin')
    assert.equal(customer.accessToken, 'access-customer')
    assert.equal(admin.accessToken, 'access-admin')
  })
  const authenticate = createSuperAdminAuthenticate({
    verifyToken: (token) => jwt.verify(token, superSecret),
  })
  const superAdminRouter = createSuperAdminRouter({ service, authenticate })
  const apiRouter = Router()
  apiRouter.use('/super-admin', superAdminRouter)

  const regularAuthenticate = createAuthenticate({
    UserModel,
    verifyAccessToken: (token) =>
      jwt.verify(token, process.env.JWT_ACCESS_SECRET),
  })
  apiRouter.get(
    '/admin/protected',
    regularAuthenticate,
    authorizeRoles('admin'),
    (_req, res) => res.json({ success: true }),
  )

  const app = createApp({
    apiRouter,
    corsOrigins: ['http://localhost:5173'],
    readinessCheck: async () => true,
    rateLimitOptions: { windowMs: 60_000, limit: 100 },
  })
  const { server, baseUrl } = await startHttpServer(app)
  const json = (body) => ({
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })

  try {
    const invalid = await fetch(`${baseUrl}/api/v1/super-admin/auth/login`, json({
      loginCode: '01305154351',
      password: 'wrong',
    }))
    assert.equal(invalid.status, 401)

    const login = await fetch(`${baseUrl}/api/v1/super-admin/auth/login`, json({
      loginCode: '01305154351',
      password: 'dCbPRvYWgK6YaPht',
    }))
    assert.equal(login.status, 200)
    const loginData = await login.json()
    const superToken = loginData.data.accessToken

    const unauthorized = await fetch(`${baseUrl}/api/v1/super-admin/admins`)
    assert.equal(unauthorized.status, 401)

    const create = await fetch(`${baseUrl}/api/v1/super-admin/admins`, {
      ...json({
        name: 'Test Admin',
        email: 'admin@example.com',
        phone: '01712345678',
        password: 'StrongPass1',
      }),
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${superToken}`,
      },
    })
    assert.equal(create.status, 201)
    const created = (await create.json()).data

    const duplicate = await fetch(`${baseUrl}/api/v1/super-admin/admins`, {
      ...json({
        name: 'Duplicate',
        email: 'admin@example.com',
        phone: '01812345678',
        password: 'StrongPass1',
      }),
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${superToken}`,
      },
    })
    assert.equal(duplicate.status, 409)

    const list = await fetch(`${baseUrl}/api/v1/super-admin/admins`, {
      headers: { authorization: `Bearer ${superToken}` },
    })
    const listed = await list.json()
    assert.equal(listed.data.counts.total, 1)
    assert.equal(listed.data.counts.active, 1)

    const regularToken = jwt.sign(
      { sub: created._id, role: 'admin' },
      process.env.JWT_ACCESS_SECRET,
    )
    const regularAdmin = await fetch(`${baseUrl}/api/v1/admin/protected`, {
      headers: { authorization: `Bearer ${regularToken}` },
    })
    assert.equal(regularAdmin.status, 200)

    const block = await fetch(
      `${baseUrl}/api/v1/super-admin/admins/${created._id}/status`,
      {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${superToken}`,
        },
        body: JSON.stringify({ status: 'blocked' }),
      },
    )
    assert.equal(block.status, 200)

    const revoked = await fetch(`${baseUrl}/api/v1/admin/protected`, {
      headers: { authorization: `Bearer ${regularToken}` },
    })
    assert.equal(revoked.status, 403)

    const unblock = await fetch(
      `${baseUrl}/api/v1/super-admin/admins/${created._id}/status`,
      {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${superToken}`,
        },
        body: JSON.stringify({ status: 'active' }),
      },
    )
    assert.equal(unblock.status, 200)

    const restored = await fetch(`${baseUrl}/api/v1/admin/protected`, {
      headers: { authorization: `Bearer ${regularToken}` },
    })
    assert.equal(restored.status, 200)

    const regularCannotUseSuper = await fetch(
      `${baseUrl}/api/v1/super-admin/admins`,
      { headers: { authorization: `Bearer ${regularToken}` } },
    )
    assert.equal(regularCannotUseSuper.status, 401)

    const superCannotUseAdmin = await fetch(
      `${baseUrl}/api/v1/admin/protected`,
      { headers: { authorization: `Bearer ${superToken}` } },
    )
    assert.equal(superCannotUseAdmin.status, 401)

    const update = await fetch(
      `${baseUrl}/api/v1/super-admin/admins/${created._id}`,
      {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${superToken}`,
        },
        body: JSON.stringify({
          name: 'Updated Admin',
          password: 'UpdatedPass1',
        }),
      },
    )
    assert.equal(update.status, 200)
    assert.equal((await update.json()).data.name, 'Updated Admin')
    assert.equal(
      await bcrypt.compare('UpdatedPass1', collection[0].passwordHash),
      true,
    )

    const remove = await fetch(
      `${baseUrl}/api/v1/super-admin/admins/${created._id}`,
      {
        method: 'DELETE',
        headers: { authorization: `Bearer ${superToken}` },
      },
    )
    assert.equal(remove.status, 200)
  } finally {
    await closeHttpServer(server)
  }
})
