import {
  deleteProductImage,
  uploadProductImages,
} from '../services/uploadService.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ApiResponse } from '../utils/ApiResponse.js'

export const uploadProductImagesController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await uploadProductImages(req.files),
    'Product images uploaded',
    201,
  ),
)

export const deleteProductImageController = asyncHandler(async (req, res) =>
  ApiResponse.send(
    res,
    await deleteProductImage(req.body.publicId),
    'Product image deleted',
  ),
)
