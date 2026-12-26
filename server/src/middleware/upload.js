import multer from 'multer'
import { ApiError } from '../utils/ApiError.js'

export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024
export const MAX_PRODUCT_IMAGES = 5
export const MAX_PROFILE_IMAGE_BYTES = 2 * 1024 * 1024

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
])

function normalizeImageMimeType(value) {
  return value === 'image/jpg' ? 'image/jpeg' : value
}

function detectImageType(buffer) {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'image/jpeg'
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png'
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp'
  }
  return null
}

export function createProductImageUpload(options = {}) {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: options.maxBytes || MAX_PRODUCT_IMAGE_BYTES,
      files: options.maxFiles || MAX_PRODUCT_IMAGES,
    },
    fileFilter(_req, file, callback) {
      if (!ALLOWED_TYPES.has(file.mimetype)) {
        return callback(
          new ApiError(422, 'Only JPEG, PNG and WebP images are allowed'),
        )
      }
      return callback(null, true)
    },
  })

  return upload.array('images', options.maxFiles || MAX_PRODUCT_IMAGES)
}

export function verifyProductImageContent(req, _res, next) {
  for (const file of req.files || []) {
    const detected = detectImageType(file.buffer)
    if (
      !detected ||
      !ALLOWED_TYPES.has(detected) ||
      detected !== normalizeImageMimeType(file.mimetype)
    ) {
      return next(
        new ApiError(422, 'File content is not a supported image'),
      )
    }
    file.detectedMimeType = detected
  }
  return next()
}

export function productImageUpload(req, res, next) {
  createProductImageUpload()(req, res, (error) => {
    if (!error) return verifyProductImageContent(req, res, next)
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_COUNT') {
        return next(
          new ApiError(422, 'A maximum of five product images is allowed'),
        )
      }
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(422, 'An image exceeds the 5 MB limit'))
      }
      if (error.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(new ApiError(422, 'Unexpected image upload field'))
      }
    }
    return next(error)
  })
}

export function profileAvatarUpload(req, res, next) {
  createProductImageUpload({
    maxBytes: MAX_PROFILE_IMAGE_BYTES,
    maxFiles: 1,
  })(req, res, (error) => {
    if (!error) return verifyProductImageContent(req, res, next)
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(new ApiError(422, 'Upload one profile photo at a time'))
      }
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(422, 'Profile photo must be 2 MB or smaller'))
      }
    }
    return next(error)
  })
}
