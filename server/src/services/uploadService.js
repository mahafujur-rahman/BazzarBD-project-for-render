import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import cloudinary, {
  assertCloudinaryConfigured,
  isCloudinaryConfigured,
  PRODUCT_IMAGE_FOLDER,
} from '../config/cloudinary.js'
import { localUploadsDirectory } from '../config/localUploads.js'
import { env } from '../config/env.js'
import Product from '../models/Product.js'
import { ApiError } from '../utils/ApiError.js'

export const PROFILE_IMAGE_FOLDER = 'ecommerce/users/avatars'
const LOCAL_PUBLIC_ID_PREFIX = 'local:'
const MIME_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

function selectStorage(dependencies, config) {
  if (
    dependencies.cloudinary ||
    dependencies.assertCloudinaryConfigured ||
    (dependencies.isCloudinaryConfigured || isCloudinaryConfigured)()
  ) {
    return 'cloudinary'
  }
  if (config.nodeEnv === 'development') return 'local'
  throw new ApiError(
    503,
    'Cloudinary credentials are required for uploads outside local development',
  )
}

function getLocalPublicId(folder, filename) {
  return `${LOCAL_PUBLIC_ID_PREFIX}${folder}/${filename}`
}

function parseLocalPublicId(publicId, folder) {
  if (typeof publicId !== 'string') return null
  const prefix = `${LOCAL_PUBLIC_ID_PREFIX}${folder}/`
  if (!publicId.startsWith(prefix)) return null
  const filename = publicId.slice(prefix.length)
  return /^[0-9a-f-]+\.(jpg|png|webp)$/i.test(filename) ? filename : null
}

async function writeLocalImage(file, category, config, uploadsDirectory) {
  const mimeType = file.detectedMimeType || file.mimetype
  const extension = MIME_EXTENSIONS[mimeType]
  if (!extension || !file.buffer) {
    throw new ApiError(422, 'Uploaded image type is not supported')
  }

  const filename = `${randomUUID()}.${extension}`
  const targetDirectory = join(uploadsDirectory, category)
  await mkdir(targetDirectory, { recursive: true })
  await writeFile(join(targetDirectory, filename), file.buffer, { flag: 'wx' })

  const baseUrl = String(
    config.serverUrl || `http://localhost:${config.port || 5000}`,
  ).replace(/\/+$/, '')

  return {
    url: `${baseUrl}/uploads/${category}/${filename}`,
    publicId: getLocalPublicId(
      category === 'products' ? PRODUCT_IMAGE_FOLDER : PROFILE_IMAGE_FOLDER,
      filename,
    ),
    format: extension,
  }
}

async function removeLocalImage(publicId, folder, uploadsDirectory) {
  const filename = parseLocalPublicId(publicId, folder)
  if (!filename) throw new ApiError(400, 'Invalid local image publicId')
  try {
    await unlink(join(uploadsDirectory, folder === PRODUCT_IMAGE_FOLDER ? 'products' : 'avatars', filename))
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw new ApiError(502, 'Local image deletion failed')
    }
  }
}

function uploadToCloudinary(cloudinaryClient, file, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinaryClient.uploader.upload_stream(
      options,
      (error, result) => {
        if (error || !result?.secure_url) {
          reject(error || new Error('Image upload returned no URL'))
          return
        }
        resolve(result)
      },
    )
    stream.end(file.buffer)
  })
}

export function createProfileAvatarService(dependencies = {}) {
  const cloudinaryClient = dependencies.cloudinary || cloudinary
  const assertConfigured =
    dependencies.assertCloudinaryConfigured || assertCloudinaryConfigured
  const config = dependencies.env || env
  const uploadsDirectory = dependencies.uploadsDirectory || localUploadsDirectory

  async function uploadProfileAvatar(userId, file) {
    if (!file?.buffer) {
      throw new ApiError(400, 'A profile photo is required')
    }

    if (selectStorage(dependencies, config) === 'local') {
      const uploaded = await writeLocalImage(file, 'avatars', config, uploadsDirectory)
      return { url: uploaded.url }
    }

    assertConfigured()
    try {
      const result = await uploadToCloudinary(cloudinaryClient, file, {
        folder: PROFILE_IMAGE_FOLDER,
        public_id: String(userId),
        overwrite: true,
        resource_type: 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        format: 'auto',
        transformation: [
          { width: 512, height: 512, crop: 'fill', gravity: 'face' },
          { quality: 'auto', fetch_format: 'auto' },
        ],
      })
      return { url: result.secure_url }
    } catch {
      throw new ApiError(502, 'Profile photo upload failed')
    }
  }

  return { uploadProfileAvatar }
}

const profileAvatarService = createProfileAvatarService()
export const uploadProfileAvatar = profileAvatarService.uploadProfileAvatar

export function createProductImageService(dependencies = {}) {
  const cloudinaryClient = dependencies.cloudinary || cloudinary
  const ProductModel = dependencies.ProductModel || Product
  const assertConfigured =
    dependencies.assertCloudinaryConfigured || assertCloudinaryConfigured
  const config = dependencies.env || env
  const uploadsDirectory = dependencies.uploadsDirectory || localUploadsDirectory

  async function uploadBuffer(file, storage) {
    if (storage === 'local') {
      return writeLocalImage(file, 'products', config, uploadsDirectory)
    }

    assertConfigured()
    const result = await uploadToCloudinary(cloudinaryClient, file, {
      folder: PRODUCT_IMAGE_FOLDER,
      resource_type: 'image',
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
      format: 'auto',
      transformation: [
        { quality: 'auto', fetch_format: 'auto' },
        { width: 1600, height: 1600, crop: 'limit' },
      ],
    })
    return {
      url: result.secure_url,
      publicId: result.public_id,
      format: result.format,
      width: result.width,
      height: result.height,
    }
  }

  async function uploadProductImages(files) {
    if (!files?.length) {
      throw new ApiError(400, 'At least one product image is required')
    }

    const storage = selectStorage(dependencies, config)
    const uploaded = []
    try {
      for (const file of files) {
        uploaded.push(await uploadBuffer(file, storage))
      }
      return uploaded
    } catch (error) {
      await cleanupOrphans(uploaded)
      if (error instanceof ApiError) throw error
      throw new ApiError(
        502,
        storage === 'local' ? 'Local image upload failed' : 'Cloudinary upload failed',
      )
    }
  }

  async function cleanupOrphans(images) {
    for (const image of images) {
      if (parseLocalPublicId(image?.publicId, PRODUCT_IMAGE_FOLDER)) {
        try {
          await removeLocalImage(
            image.publicId,
            PRODUCT_IMAGE_FOLDER,
            uploadsDirectory,
          )
        } catch {
          // Cleanup is best-effort; the original error remains actionable.
        }
        continue
      }

      if (!isManagedPublicId(image?.publicId)) continue
      try {
        const referenced = await ProductModel.exists({
          'images.publicId': image.publicId,
        })
        if (!referenced) {
          await cloudinaryClient.uploader.destroy(image.publicId, {
            resource_type: 'image',
            invalidate: true,
          })
        }
      } catch {
        // Cleanup is best-effort; the original error remains actionable.
      }
    }
  }

  function isManagedPublicId(publicId) {
    if (parseLocalPublicId(publicId, PRODUCT_IMAGE_FOLDER)) return true
    if (
      typeof publicId !== 'string' ||
      !publicId.startsWith(`${PRODUCT_IMAGE_FOLDER}/`) ||
      publicId.includes('\\')
    ) {
      return false
    }

    const segments = publicId
      .slice(`${PRODUCT_IMAGE_FOLDER}/`.length)
      .split('/')
    return (
      segments.length > 0 &&
      segments.every(
        (segment) =>
          segment !== '.' &&
          segment !== '..' &&
          /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(segment),
      )
    )
  }

  async function deleteProductImage(publicId) {
    if (!isManagedPublicId(publicId)) {
      throw new ApiError(400, 'Invalid managed product image publicId')
    }

    const referenced = await ProductModel.exists({
      'images.publicId': publicId,
    })
    if (referenced) {
      throw new ApiError(
        409,
        'Image is referenced by a product and cannot be deleted',
      )
    }

    if (parseLocalPublicId(publicId, PRODUCT_IMAGE_FOLDER)) {
      await removeLocalImage(publicId, PRODUCT_IMAGE_FOLDER, uploadsDirectory)
      return { publicId, deleted: true }
    }

    assertConfigured()
    const result = await cloudinaryClient.uploader.destroy(publicId, {
      resource_type: 'image',
      invalidate: true,
    })
    if (result?.result !== 'ok' && result?.result !== 'not found') {
      throw new ApiError(502, 'Cloudinary deletion failed')
    }
    return { publicId, deleted: true }
  }

  return {
    uploadProductImages,
    cleanupOrphans,
    deleteProductImage,
    isManagedPublicId,
  }
}

const productImageService = createProductImageService()

export const uploadProductImages = productImageService.uploadProductImages
export const cleanupOrphans = productImageService.cleanupOrphans
export const deleteProductImage = productImageService.deleteProductImage
