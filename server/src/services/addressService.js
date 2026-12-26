import User from '../models/User.js'
import { ApiError } from '../utils/ApiError.js'
import { normalizeBangladeshPhone } from '../utils/phone.js'

function normalizeAddress(address) {
  return {
    ...address,
    phone: normalizeBangladeshPhone(address.phone),
  }
}

export function createAddressService(dependencies = {}) {
  const UserModel = dependencies.UserModel || User

  async function listAddresses(userId) {
    const user = await UserModel.findById(userId)
    if (!user) throw new ApiError(404, 'User not found')
    return user.addresses
  }

  async function addAddress(userId, payload) {
    const user = await UserModel.findById(userId)
    if (!user) throw new ApiError(404, 'User not found')
    if (user.addresses.length >= 10) {
      throw new ApiError(422, 'A customer can save at most 10 addresses')
    }

    const address = normalizeAddress(payload)
    if (address.isDefault) {
      user.addresses.forEach((entry) => {
        entry.isDefault = false
      })
    }
    user.addresses.push(address)
    await user.save()
    return user.addresses
  }

  async function updateAddress(userId, addressId, payload) {
    const user = await UserModel.findById(userId)
    if (!user) throw new ApiError(404, 'User not found')
    const address = user.addresses.id(addressId)
    if (!address) throw new ApiError(404, 'Address not found')

    const normalized = { ...payload }
    if (payload.phone) {
      normalized.phone = normalizeBangladeshPhone(payload.phone)
    }
    if (payload.isDefault) {
      user.addresses.forEach((entry) => {
        entry.isDefault = false
      })
    }
    Object.assign(address, normalized)
    await user.save()
    return user.addresses
  }

  async function deleteAddress(userId, addressId) {
    const user = await UserModel.findById(userId)
    if (!user) throw new ApiError(404, 'User not found')
    if (!user.addresses.id(addressId)) {
      throw new ApiError(404, 'Address not found')
    }
    user.addresses.pull(addressId)
    await user.save()
    return user.addresses
  }

  return { listAddresses, addAddress, updateAddress, deleteAddress }
}

const addressService = createAddressService()

export const listAddresses = addressService.listAddresses
export const addAddress = addressService.addAddress
export const updateAddress = addressService.updateAddress
export const deleteAddress = addressService.deleteAddress
