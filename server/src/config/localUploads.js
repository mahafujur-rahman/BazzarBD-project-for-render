import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const currentDirectory = dirname(fileURLToPath(import.meta.url))

export const localUploadsDirectory = resolve(currentDirectory, '../../uploads')
