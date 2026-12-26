import { randomBytes } from 'node:crypto'
import { copyFile, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const files = [
  ['server/.env.example', 'server/.env'],
  ['client/.env.example', 'client/.env'],
]

for (const [templatePath, targetPath] of files) {
  const template = resolve(projectRoot, templatePath)
  const target = resolve(projectRoot, targetPath)

  try {
    await readFile(target)
    console.log(`Keeping existing ${targetPath}`)
    continue
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  await copyFile(template, target)
  console.log(`Created ${targetPath}`)
}

const serverEnvPath = resolve(projectRoot, 'server/.env')
let serverEnv = await readFile(serverEnvPath, 'utf8')
let generatedSecretCount = 0
const localSecrets = {
  JWT_ACCESS_SECRET: randomBytes(48).toString('base64url'),
  JWT_REFRESH_SECRET: randomBytes(48).toString('base64url'),
  COUPON_IDENTITY_SECRET: randomBytes(48).toString('base64url'),
}

for (const [name, value] of Object.entries(localSecrets)) {
  const line = new RegExp(`^${name}=(.*)$`, 'm')
  serverEnv = serverEnv.replace(line, (match, existingValue) => {
    if (!existingValue.startsWith('replace-with')) return match
    generatedSecretCount += 1
    return `${name}=${value}`
  })
}

if (generatedSecretCount > 0) {
  await writeFile(serverEnvPath, serverEnv)
  console.log(`Generated ${generatedSecretCount} local secrets in server/.env`)
}
