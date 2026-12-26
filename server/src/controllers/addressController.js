import {
  addAddress,
  deleteAddress,
  listAddresses,
  updateAddress,
} from '../services/addressService.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ApiResponse } from '../utils/ApiResponse.js'

export const listAddressesController = asyncHandler(async (req, res) =>
  ApiResponse.send(res, await listAddresses(req.user.id), 'Addresses retrieved'),
)

export const addAddressController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await addAddress(req.user.id, req.body),
    'Address added',
    201,
  ),
)

export const updateAddressController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await updateAddress(req.user.id, req.params.id, req.body),
    'Address updated',
  ),
)

export const deleteAddressController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await deleteAddress(req.user.id, req.params.id),
    'Address deleted',
  ),
)
