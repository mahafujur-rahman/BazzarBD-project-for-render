import { env } from '../src/config/env.js'

if (!env.resend.apiKey || !env.resend.from) {
  console.error(
    'Resend is incomplete. Set RESEND_API_KEY and RESEND_FROM in server/.env.',
  )
  process.exitCode = 1
} else {
  console.log('Resend configuration is present.')
  console.log('No test email was sent. Send a verification email to test delivery.')
}
