import 'dotenv/config'
import process from 'node:process'
import readline from 'node:readline/promises'
import bcrypt from 'bcryptjs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import User from '../src/models/User.js'
import { connectDatabase, disconnectDatabase } from '../src/config/db.js'
import { normalizeBangladeshPhone } from '../src/utils/phone.js'

function isMainModule() {
  return (
    Boolean(process.argv[1]) &&
    import.meta.url === pathToFileURL(resolve(process.argv[1])).href
  )
}

async function promptHidden(label) {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) {
    throw new Error('Interactive password input requires a TTY')
  }

  process.stdout.write(label)
  process.stdin.setRawMode(true)
  process.stdin.resume()
  process.stdin.setEncoding('utf8')

  return new Promise((resolveInput, rejectInput) => {
    let value = ''

    const finish = () => {
      process.stdin.removeListener('data', onData)
      process.stdin.setRawMode(false)
      process.stdin.pause()
      process.stdout.write('\n')
      resolveInput(value)
    }

    const onData = (chunk) => {
      if (chunk === '\r' || chunk === '\n') {
        finish()
        return
      }
      if (chunk === '\u0003') {
        process.stdin.removeListener('data', onData)
        process.stdin.setRawMode(false)
        process.stdin.pause()
        rejectInput(new Error('Input cancelled'))
        return
      }
      if (chunk === '\u007f' || chunk === '\b') {
        value = value.slice(0, -1)
        return
      }
      value += chunk
      process.stdout.write('*')
    }

    process.stdin.on('data', onData)
  })
}

async function promptCredentials() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  })

  try {
    const name = await rl.question('Admin name: ')
    const email = await rl.question('Admin email (optional): ')
    const phone = await rl.question('Admin phone (optional): ')
    rl.close()
    const password = await promptHidden('Admin password: ')
    return { name, email, phone, password }
  } catch (error) {
    rl.close()
    throw error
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
    throw new Error(
      'Admin password must be at least 8 characters and include uppercase, lowercase and a number',
    )
  }
}

export async function createAdmin({
  name,
  email,
  phone,
  password,
  UserModel = User,
  hashPassword = bcrypt.hash,
}) {
  validatePassword(password)
  const normalizedEmail = email ? String(email).trim().toLowerCase() : null
  const normalizedPhone = phone ? normalizeBangladeshPhone(phone) : null

  if (!normalizedEmail && !normalizedPhone) {
    throw new Error('Admin email or phone is required')
  }

  const identities = [
    ...(normalizedEmail ? [{ email: normalizedEmail }] : []),
    ...(normalizedPhone ? [{ phone: normalizedPhone }] : []),
  ]
  const existing = await UserModel.findOne({ $or: identities })
  if (existing) {
    throw new Error('Admin identity already exists; no account was created')
  }

  const passwordHash = await hashPassword(password, 12)
  try {
    await UserModel.create({
      name,
      email: normalizedEmail,
      phone: normalizedPhone,
      passwordHash,
      role: 'admin',
      status: 'active',
      emailVerified: normalizedEmail ? true : false,
    })
  } catch (error) {
    if (error?.code === 11000) {
      throw new Error('Admin identity already exists; no account was created')
    }
    throw error
  }
}

export function describeProvisioningFailure(error) {
  const message = error instanceof Error ? error.message : ''
  if (
    message.startsWith('Admin password must be') ||
    message.startsWith('Admin email or phone is required') ||
    message.startsWith('Admin identity already exists') ||
    message === 'Interactive password input requires a TTY'
  ) {
    return message
  }
  if (error?.code === 11000) {
    return 'Admin identity already exists; no account was created'
  }
  if (error?.code === 18 || error?.codeName === 'AuthenticationFailed') {
    return 'MongoDB authentication failed. Check the database username/password in MONGODB_URI.'
  }
  if (['MongoServerSelectionError', 'MongoNetworkError', 'MongoParseError'].includes(error?.name)) {
    return 'Could not connect to MongoDB. Check MONGODB_URI and the database network/IP allowlist.'
  }
  if (error?.name === 'MongoServerError' || error?.name === 'MongooseError') {
    return `MongoDB provisioning failed (${error.name}${error.code ? ` ${error.code}` : ''}). Check database permissions and indexes.`
  }
  return `Admin provisioning failed (${error?.name || 'unknown error'}). Check the database configuration and admin input.`
}

if (isMainModule()) {
  const credentials = {
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    phone: process.env.ADMIN_PHONE,
    password: process.env.ADMIN_PASSWORD,
  }

  const hasEnvCredentials =
    credentials.name &&
    credentials.password &&
    (credentials.email || credentials.phone)

  const selected = hasEnvCredentials ? credentials : await promptCredentials()

  try {
    await connectDatabase()
    await createAdmin(selected)
    console.log('Admin provisioned')
  } catch (error) {
    console.error(describeProvisioningFailure(error))
    process.exitCode = 1
  } finally {
    await disconnectDatabase()
  }
}
