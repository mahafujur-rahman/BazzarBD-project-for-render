import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import PasswordResetToken from '../models/PasswordResetToken.js'
import EmailVerificationToken from '../models/EmailVerificationToken.js'
import RefreshSession from '../models/RefreshSession.js'
import { normalizeBangladeshPhone } from '../utils/phone.js'
import { ApiError } from '../utils/ApiError.js'

function customerSummary(customer) {
  return {
    _id: customer._id,
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    status: customer.status,
    emailVerified: customer.emailVerified,
    createdAt: customer.createdAt,
  }
}

export function createAdminCustomerService(dependencies = {}) {
  const UserModel = dependencies.UserModel || User
  const PasswordResetTokenModel =
    dependencies.PasswordResetTokenModel || PasswordResetToken
  const EmailVerificationTokenModel =
    dependencies.EmailVerificationTokenModel || EmailVerificationToken
  const RefreshSessionModel = dependencies.RefreshSessionModel || RefreshSession
  const hashPassword = dependencies.hashPassword || bcrypt.hash
  const normalizePhone =
    dependencies.normalizeBangladeshPhone || normalizeBangladeshPhone
  const now = dependencies.now || (() => new Date())

  async function createCustomer(payload) {
    const email = String(payload.email || '').trim().toLowerCase()
    const phone = payload.phone ? normalizePhone(payload.phone) : null
    const identity = {
      $or: [{ email }, ...(phone ? [{ phone }] : [])],
    }
    if (await UserModel.findOne(identity)) {
      throw new ApiError(409, 'Email or phone is already in use')
    }

    let customer
    try {
      customer = await UserModel.create({
        name: String(payload.name).trim(),
        email,
        phone,
        passwordHash: await hashPassword(crypto.randomBytes(32).toString('hex'), 12),
        role: 'customer',
        status: 'active',
        emailVerified: false,
      })
    } catch (error) {
      if (error?.code === 11000) {
        throw new ApiError(409, 'Email or phone is already in use')
      }
      throw error
    }

    return { customer: customerSummary(customer) }
  }

  async function updateCustomer(customerId, payload) {
    const customer = await UserModel.findOne({
      _id: customerId,
      role: 'customer',
      deletedAt: null,
    })
    if (!customer) throw new ApiError(404, 'Customer not found')

    const updates = {}
    if (payload.name !== undefined) updates.name = String(payload.name).trim()
    if (payload.email !== undefined) {
      updates.email = String(payload.email).trim().toLowerCase()
      if (updates.email !== customer.email) updates.emailVerified = false
    }
    if (payload.phone !== undefined) {
      updates.phone = payload.phone ? normalizePhone(payload.phone) : null
    }
    if (!Object.keys(updates).length) {
      throw new ApiError(422, 'At least one customer field is required')
    }

    const identityFilters = [
      ...(updates.email ? [{ email: updates.email }] : []),
      ...(updates.phone ? [{ phone: updates.phone }] : []),
    ]
    if (
      identityFilters.length &&
      await UserModel.findOne({
        _id: { $ne: customerId },
        $or: identityFilters,
      })
    ) {
      throw new ApiError(409, 'Email or phone is already in use')
    }

    Object.assign(customer, updates)
    try {
      await customer.save()
    } catch (error) {
      if (error?.code === 11000) {
        throw new ApiError(409, 'Email or phone is already in use')
      }
      throw error
    }
    return customerSummary(customer)
  }

  async function deleteCustomer(customerId) {
    const result = await UserModel.deleteOne({
      _id: customerId,
      role: 'customer',
    })
    if (!result.deletedCount) throw new ApiError(404, 'Customer not found')
    await Promise.all([
      PasswordResetTokenModel.deleteMany({ user: customerId }),
      EmailVerificationTokenModel.deleteMany({ user: customerId }),
      RefreshSessionModel.updateMany(
        { user: customerId, revokedAt: null },
        { $set: { revokedAt: now() } },
      ),
    ])
    return { deleted: true }
  }

  return {
    createCustomer,
    updateCustomer,
    deleteCustomer,
  }
}

const adminCustomerService = createAdminCustomerService()

export const createCustomer = adminCustomerService.createCustomer
export const updateCustomer = adminCustomerService.updateCustomer
export const deleteCustomer = adminCustomerService.deleteCustomer
