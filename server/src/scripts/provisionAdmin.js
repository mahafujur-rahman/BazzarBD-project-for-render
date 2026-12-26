import 'dotenv/config'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { createAdmin } from '../../scripts/createAdmin.js'
import { connectDatabase, disconnectDatabase } from '../config/db.js'

function isMainModule() {
  return (
    Boolean(process.argv[1]) &&
    import.meta.url === pathToFileURL(resolve(process.argv[1])).href
  )
}

export async function provisionAdminFromEnvironment() {
  const credentials = {
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    phone: process.env.ADMIN_PHONE,
    password: process.env.ADMIN_PASSWORD,
  }

  if (
    !credentials.name ||
    !credentials.password ||
    (!credentials.email && !credentials.phone)
  ) {
    throw new Error(
      'ADMIN_NAME, ADMIN_PASSWORD and ADMIN_EMAIL or ADMIN_PHONE are required',
    )
  }

  await connectDatabase()
  try {
    await createAdmin(credentials)
  } finally {
    await disconnectDatabase()
  }
}

if (isMainModule()) {
  try {
    await provisionAdminFromEnvironment()
    console.log('Admin provisioned')
  } catch {
    console.error(
      'Admin provisioning failed. Check the supplied credentials and database configuration.',
    )
    process.exitCode = 1
  }
}
