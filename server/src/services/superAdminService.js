import bcrypt from 'bcryptjs'
import { timingSafeEqual } from 'node:crypto'
import User from '../models/User.js'
import RefreshSession from '../models/RefreshSession.js'
import { ApiError } from '../utils/ApiError.js'
import { normalizeBangladeshPhone } from '../utils/phone.js'
import { signSuperAdminToken } from '../utils/superAdminJwt.js'
import { env } from '../config/env.js'

function adminSummary(admin) {
  return {
    _id: admin._id,
    name: admin.name,
    email: admin.email,
    phone: admin.phone,
    status: admin.status,
    createdAt: admin.createdAt,
  }
}

function validatePassword(password) {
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

export function createSuperAdminService(dependencies = {}) {
  const UserModel = dependencies.UserModel || User
  const RefreshSessionModel =
    dependencies.RefreshSessionModel || RefreshSession
  const hashPassword = dependencies.hashPassword || bcrypt.hash
  const normalizePhone =
    dependencies.normalizeBangladeshPhone || normalizeBangladeshPhone
  const config = dependencies.env || env
  const signToken =
    dependencies.signToken ||
    (() =>
      signSuperAdminToken(
        config.superAdmin.jwtSecret,
        config.superAdmin.accessTtl,
      ))
  const now = dependencies.now || (() => new Date())

  async function login({ loginCode, password }) {
    const configuredCode = String(config.superAdmin.loginCode || '')
    const configuredPassword = String(config.superAdmin.password || '')
    if (!configuredCode || !configuredPassword || !config.superAdmin.jwtSecret) {
      throw new ApiError(503, 'Super Admin authentication is not configured')
    }
    const suppliedPassword = String(password || '')
    const passwordMatches =
      suppliedPassword.length === configuredPassword.length &&
      timingSafeEqual(
        Buffer.from(suppliedPassword),
        Buffer.from(configuredPassword),
      )
    if (
      String(loginCode || '').trim() !== configuredCode ||
      !passwordMatches
    ) {
      throw new ApiError(401, 'Invalid Super Admin credentials')
    }
    return { accessToken: signToken() }
  }

  async function listAdmins() {
    const filter = { role: 'admin', deletedAt: null }
    const [admins, total, active, blocked] = await Promise.all([
      UserModel.find(filter)
        .select('name email phone status createdAt')
        .sort({ createdAt: -1 })
        .lean(),
      UserModel.countDocuments(filter),
      UserModel.countDocuments({ ...filter, status: 'active' }),
      UserModel.countDocuments({ ...filter, status: 'blocked' }),
    ])
    return {
      admins,
      counts: { total, active, blocked },
    }
  }

  async function createAdmin(payload) {
    validatePassword(payload.password)
    const email = String(payload.email || '').trim().toLowerCase()
    const phone = normalizePhone(payload.phone)
    const identity = {
      $or: [{ email }, { phone }],
    }
    if (await UserModel.findOne(identity)) {
      throw new ApiError(409, 'Email or phone is already in use')
    }

    let admin
    try {
      admin = await UserModel.create({
        name: String(payload.name).trim(),
        email,
        phone,
        passwordHash: await hashPassword(payload.password, 12),
        role: 'admin',
        status: 'active',
        emailVerified: true,
        phoneVerified: true,
        deletedAt: null,
      })
    } catch (error) {
      if (error?.code === 11000) {
        throw new ApiError(409, 'Email or phone is already in use')
      }
      throw error
    }
    return adminSummary(admin)
  }

  async function updateAdmin(adminId, payload) {
    const admin = await UserModel.findOne({
      _id: adminId,
      role: 'admin',
      deletedAt: null,
    })
    if (!admin) throw new ApiError(404, 'Admin not found')

    const updates = {}
    if (payload.name !== undefined) {
      updates.name = String(payload.name).trim()
    }
    if (payload.email !== undefined) {
      updates.email = String(payload.email).trim().toLowerCase()
    }
    if (payload.phone !== undefined) {
      updates.phone = normalizePhone(payload.phone)
    }
    if (payload.password) {
      validatePassword(payload.password)
      updates.passwordHash = await hashPassword(payload.password, 12)
    }
    if (!Object.keys(updates).length) {
      throw new ApiError(422, 'At least one admin field is required')
    }

    const identityFilters = [
      ...(updates.email ? [{ email: updates.email }] : []),
      ...(updates.phone ? [{ phone: updates.phone }] : []),
    ]
    if (
      identityFilters.length &&
      await UserModel.findOne({
        _id: { $ne: adminId },
        $or: identityFilters,
      })
    ) {
      throw new ApiError(409, 'Email or phone is already in use')
    }

    Object.assign(admin, updates)
    try {
      await admin.save()
    } catch (error) {
      if (error?.code === 11000) {
        throw new ApiError(409, 'Email or phone is already in use')
      }
      throw error
    }
    return adminSummary(admin)
  }

  async function deleteAdmin(adminId) {
    const result = await UserModel.deleteOne({
      _id: adminId,
      role: 'admin',
    })
    if (!result.deletedCount) throw new ApiError(404, 'Admin not found')
    await RefreshSessionModel.updateMany(
      { user: adminId, revokedAt: null },
      { $set: { revokedAt: now() } },
    )
    return { deleted: true }
  }

  async function updateAdminStatus(adminId, status) {
    const admin = await UserModel.findOneAndUpdate(
      { _id: adminId, role: 'admin', deletedAt: null },
      { status },
      { new: true, runValidators: true },
    ).select('name email phone status createdAt')
    if (!admin) throw new ApiError(404, 'Admin not found')
    if (status === 'blocked') {
      await RefreshSessionModel.updateMany(
        { user: adminId, revokedAt: null },
        { $set: { revokedAt: now() } },
      )
    }
    return adminSummary(admin)
  }

  return {
    login,
    listAdmins,
    createAdmin,
    updateAdmin,
    deleteAdmin,
    updateAdminStatus,
  }
}

const superAdminService = createSuperAdminService()

export const loginSuperAdmin = superAdminService.login
export const listAdmins = superAdminService.listAdmins
export const createAdmin = superAdminService.createAdmin
export const updateAdmin = superAdminService.updateAdmin
export const deleteAdmin = superAdminService.deleteAdmin
export const updateAdminStatus = superAdminService.updateAdminStatus
