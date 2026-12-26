import { env } from '../config/env.js'

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
}

function emailLayout({ preheader, eyebrow, title, content }) {
  const safePreheader = escapeHtml(preheader)
  const safeEyebrow = escapeHtml(eyebrow)
  const safeTitle = escapeHtml(title)
  return `
    <!doctype html>
    <html>
      <body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,'Helvetica Neue',sans-serif;color:#0f172a">
        <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${safePreheader}</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;background:#f1f5f9">
          <tr>
            <td align="center" style="padding:32px 16px">
              <table role="presentation" width="620" cellpadding="0" cellspacing="0" style="width:100%;max-width:620px;background:#ffffff;border:1px solid #e2e8f0;border-radius:20px;overflow:hidden;box-shadow:0 18px 45px rgba(15,23,42,0.08)">
                <tr>
                  <td style="padding:30px 32px;background:#062d26;background-image:linear-gradient(135deg,#062d26,#064e3b)">
                    <p style="margin:0 0 10px;color:#6ee7b7;font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">${safeEyebrow}</p>
                    <h1 style="margin:0;color:#ffffff;font-size:26px;line-height:1.25;font-weight:bold">${safeTitle}</h1>
                  </td>
                </tr>
                <tr>
                  <td style="padding:32px">${content}</td>
                </tr>
                <tr>
                  <td style="padding:22px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;color:#64748b;font-size:12px;line-height:1.6">
                    <strong style="color:#334155">BazaarBD</strong><br />
                    Thoughtful products, honest BDT prices, and reliable delivery across Bangladesh.
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `
}

export function createEmailService(
  config = env,
  fetchImpl = globalThis.fetch,
) {
  function isConfigured() {
    return Boolean(config.resend?.apiKey && config.resend?.from)
  }

  async function sendMail({ to, subject, text, html, attachments = [] }) {
    if (!isConfigured()) {
      if (config.nodeEnv === 'test') return
      throw new Error(
        'Resend email API is not configured; set RESEND_API_KEY and RESEND_FROM',
      )
    }

    if (typeof fetchImpl !== 'function') {
      throw new Error('Fetch is unavailable for the Resend email API')
    }

    const recipients = Array.isArray(to) ? to : [to]
    const payload = {
      from: config.resend.from,
      to: recipients.map((recipient) =>
        typeof recipient === 'string' ? recipient : recipient.email,
      ),
      subject,
      text,
      html,
    }

    if (attachments.length) {
      payload.attachments = attachments.map((attachment) => ({
        filename: attachment.filename,
        content: Buffer.from(attachment.content).toString('base64'),
        content_type: attachment.contentType,
      }))
    }

    const response = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        authorization: `Bearer ${config.resend.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    })

    if (!response.ok) {
      let providerError = {}
      try {
        providerError = await response.json()
      } catch {
        providerError = {}
      }

      const providerCode = typeof providerError.name === 'string'
        ? providerError.name.slice(0, 80)
        : ''
      const providerMessage = typeof providerError.message === 'string'
        ? providerError.message
          .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
          .slice(0, 240)
        : ''
      const details = [providerCode, providerMessage].filter(Boolean).join(': ')

      throw new Error(
        `Resend email API request failed (${response.status})${details ? ` - ${details}` : ''}`,
      )
    }
  }

  async function sendVerificationEmail({ to, name, code }) {
    const expiresIn =
      config.emailVerificationMinutes % 60 === 0
        ? `${config.emailVerificationMinutes / 60} hours`
        : `${config.emailVerificationMinutes} minutes`
    await sendMail({
        to,
        subject: 'Your BazaarBD verification code',
        text: `Hi ${name}, your BazaarBD verification code is ${code}. It expires in ${expiresIn}.`,
        html: emailLayout({
          preheader: `Your BazaarBD verification code expires in ${expiresIn}.`,
          eyebrow: 'Account verification',
          title: 'Verify your email address',
          content: `
            <p style="margin:0 0 16px;color:#334155;font-size:15px;line-height:1.7">Hi ${escapeHtml(name)}, enter this code on the BazaarBD verification page:</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0">
              <tr><td align="center" style="padding:22px;border:1px solid #a7f3d0;border-radius:16px;background:#ecfdf5;color:#065f46;font-size:34px;font-weight:bold;letter-spacing:10px">${code}</td></tr>
            </table>
            <p style="margin:0;color:#64748b;font-size:13px;line-height:1.6">This code expires in <strong>${expiresIn}</strong> and can only be used once.</p>
          `,
        }),
    })
  }

  async function sendPasswordResetOtpEmail({ to, name, code }) {
    await sendMail({
      to,
      subject: 'Your BazaarBD password reset code',
      text: [
        `Hi ${name},`,
        `Your BazaarBD password reset verification code is ${code}.`,
        'It expires in 2 minutes and can only be used once.',
        'Do not share this code with anyone. BazaarBD will never ask you to share it.',
      ].join('\n\n'),
      html: emailLayout({
          preheader: 'Your BazaarBD password reset code expires in 2 minutes.',
          eyebrow: 'Account security',
          title: 'Reset your password',
          content: `
            <p style="margin:0 0 16px;color:#334155;font-size:15px;line-height:1.7">Hi ${escapeHtml(name)}, use this verification code to continue resetting your BazaarBD password:</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0">
              <tr><td align="center" style="padding:22px;border:1px solid #a7f3d0;border-radius:16px;background:#ecfdf5;color:#065f46;font-size:34px;font-weight:bold;letter-spacing:10px">${code}</td></tr>
            </table>
            <p style="margin:0;color:#475569;font-size:14px;line-height:1.6">This code expires in <strong>2 minutes</strong> and can only be used once.</p>
            <p style="margin:18px 0 0;padding:14px;border-radius:12px;background:#fff7ed;color:#9a3412;font-size:13px;font-weight:bold">Do not share this code with anyone. BazaarBD will never ask you to share it.</p>
            <p style="margin:20px 0 0;color:#64748b;font-size:12px;line-height:1.6">If you did not request a password reset, you can safely ignore this email.</p>
          `,
      }),
    })
  }

  async function sendOrderReceiptEmail({ to, order, receiptPdf }) {
    const orderNumber = escapeHtml(order.orderNumber)
    const customerName =
      order.customerSnapshot?.name ||
        order.shippingAddress?.recipientName ||
        'Customer'
    const paymentStatus = String(order.paymentStatus || 'pending').toUpperCase()
    const itemRows = (order.items || [])
      .map((item) => `
        <tr>
          <td style="padding:10px;border-bottom:1px solid #e2e8f0">
            ${escapeHtml(item.productName)}<br />
            <span style="color:#64748b;font-size:12px">SKU ${escapeHtml(item.sku)} · Qty ${item.quantity}</span>
          </td>
          <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right">
            BDT ${Number(item.lineTotal).toLocaleString('en-US')}
          </td>
        </tr>
      `)
      .join('')
    const verifyNote = paymentStatus === 'PAID'
      ? 'Payment for this order has been confirmed.'
      : 'This is an order confirmation, not proof of payment. Payment is still pending.'

    await sendMail({
        to,
        subject: `BazaarBD order ${order.orderNumber} confirmed`,
        text: [
          `Hello ${order.customerSnapshot?.name || 'Customer'},`,
          `Your order ${order.orderNumber} has been placed.`,
          `Payment status: ${paymentStatus}.`,
          verifyNote,
          `Order total: BDT ${Number(order.pricing?.grandTotal || 0).toLocaleString('en-US')}.`,
          'Your PDF order receipt is attached.',
        ].join('\n\n'),
        html: emailLayout({
          preheader: `Order ${order.orderNumber} has been confirmed.`,
          eyebrow: 'Order confirmed',
          title: 'Thank you for your order',
          content: `
            <p style="margin:0 0 16px;color:#334155;font-size:15px;line-height:1.7">Hello ${escapeHtml(customerName)}, your order <strong>${orderNumber}</strong> has been placed.</p>
            <div style="margin:18px 0;padding:14px;border-radius:12px;background:${paymentStatus === 'PAID' ? '#ecfdf5' : '#fff7ed'};color:${paymentStatus === 'PAID' ? '#065f46' : '#9a3412'};font-size:13px;line-height:1.6">${escapeHtml(verifyNote)}</div>
            <p style="margin:0 0 16px;color:#475569;font-size:13px"><strong>Payment status:</strong> ${escapeHtml(paymentStatus)}</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px">
              <thead><tr><th style="padding:12px;text-align:left;border-bottom:2px solid #e2e8f0;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:1px">Item</th><th style="padding:12px;text-align:right;border-bottom:2px solid #e2e8f0;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:1px">Amount</th></tr></thead>
              <tbody>${itemRows}</tbody>
              <tfoot><tr><th style="padding:14px 12px;text-align:left;border-top:2px solid #e2e8f0">Order total</th><th style="padding:14px 12px;text-align:right;border-top:2px solid #e2e8f0;color:#047857;font-size:16px">BDT ${Number(order.pricing?.grandTotal || 0).toLocaleString('en-US')}</th></tr></tfoot>
            </table>
            <p style="margin:18px 0 0;color:#64748b;font-size:12px;line-height:1.6">The detailed order receipt is attached as a PDF.</p>
          `,
        }),
        attachments: [
          {
            filename: `BazaarBD-${String(order.orderNumber).replace(/[^a-z0-9_-]/gi, '')}-receipt.pdf`,
            content: receiptPdf,
            contentType: 'application/pdf',
          },
        ],
    })
  }

  async function sendOrderCompletionReceiptEmail({ to, order, receiptPdf }) {
    const orderNumber = escapeHtml(order.orderNumber)
    const customerName =
      order.customerSnapshot?.name ||
      order.shippingAddress?.recipientName ||
      'Customer'
    const total = Number(order.pricing?.grandTotal || 0).toLocaleString('en-US')
    const paymentMessage = order.paymentMethod === 'cod'
      ? 'Cash on delivery payment has been collected and confirmed.'
      : 'Your SSLCommerz payment was verified and confirmed.'
    const items = (order.items || []).map((item) => {
      const lineTotal = Number(item.lineTotal || 0).toLocaleString('en-US')
      return `${item.productName} x ${item.quantity} - BDT ${lineTotal}`
    })
    const itemRows = (order.items || []).map((item) => `
      <tr>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0">
          ${escapeHtml(item.productName)}<br />
          <span style="color:#64748b;font-size:12px">SKU ${escapeHtml(item.sku || '')} · Qty ${Number(item.quantity || 0)}</span>
        </td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right">
          BDT ${Number(item.lineTotal || 0).toLocaleString('en-US')}
        </td>
      </tr>
    `).join('')

    await sendMail({
        to,
        subject: `BazaarBD order ${order.orderNumber} completed - receipt`,
        text: [
          `Hello ${customerName},`,
          `Your order ${order.orderNumber} has been completed.`,
          paymentMessage,
          `Completed: ${order.completedAt ? new Date(order.completedAt).toLocaleString('en-BD', { timeZone: 'Asia/Dhaka' }) : 'Completed'}`,
          `Items:\n${items.join('\n') || 'No item details available.'}`,
          `Order total: BDT ${total}.`,
          'Your detailed PDF receipt is attached.',
        ].join('\n\n'),
        html: emailLayout({
          preheader: `Order ${order.orderNumber} is complete.`,
          eyebrow: 'Order receipt',
          title: 'Your order is complete',
          content: `
            <p style="margin:0 0 16px;color:#334155;font-size:15px;line-height:1.7">Hello ${escapeHtml(customerName)}, order <strong>${orderNumber}</strong> has been successfully completed.</p>
            <div style="margin:18px 0;padding:14px;border-radius:12px;background:#ecfdf5;color:#065f46;font-size:13px;line-height:1.6">${escapeHtml(paymentMessage)}</div>
            <p style="margin:0 0 18px;color:#475569;font-size:13px"><strong>Completed:</strong> ${escapeHtml(order.completedAt ? new Date(order.completedAt).toLocaleString('en-BD', { timeZone: 'Asia/Dhaka' }) : 'Completed')} (Bangladesh time)</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px">
              <thead><tr><th style="padding:12px;text-align:left;border-bottom:2px solid #e2e8f0;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:1px">Item</th><th style="padding:12px;text-align:right;border-bottom:2px solid #e2e8f0;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:1px">Amount</th></tr></thead>
              <tbody>${itemRows}</tbody>
              <tfoot><tr><th style="padding:14px 12px;text-align:left;border-top:2px solid #e2e8f0">Order total</th><th style="padding:14px 12px;text-align:right;border-top:2px solid #e2e8f0;color:#047857;font-size:16px">BDT ${total}</th></tr></tfoot>
            </table>
            <p style="margin:18px 0 0;color:#64748b;font-size:12px;line-height:1.6">Your detailed order receipt is attached as a PDF.</p>
          `,
        }),
        attachments: [
          {
            filename: `BazaarBD-${String(order.orderNumber).replace(/[^a-z0-9_-]/gi, '')}-completion-receipt.pdf`,
            content: receiptPdf,
            contentType: 'application/pdf',
          },
        ],
    })
  }

  async function sendOrderStatusEmail({ to, order, historyEntry }) {
    const customerName =
      order.customerSnapshot?.name ||
      order.shippingAddress?.recipientName ||
      'Customer'
    const orderNumber = order.orderNumber
    const statusLabels = {
      confirmed: 'Order accepted',
      processing: 'Ready to ship',
      shipped: 'Handed over to the courier',
      out_for_delivery: 'Ready for delivery',
      delivered: order.paymentMethod === 'cod'
        ? 'Handover and payment completed'
        : 'Handover and delivery completed',
      completed: 'Order completed',
      cancelled: 'Order cancelled',
      returned: 'Order returned',
    }
    const statusMessages = {
      confirmed: 'Your order has been verified and accepted.',
      processing: 'Your items have been prepared and are ready to ship.',
      shipped: 'Your order has been handed over to the delivery service.',
      out_for_delivery: 'Your order has reached the delivery facility and is ready for final delivery.',
      delivered: order.paymentMethod === 'cod'
        ? 'Your order has been delivered and your cash payment has been collected.'
        : 'Your prepaid order has been delivered.',
      completed: 'Your order has been successfully delivered and completed.',
      cancelled: 'Your order has been cancelled.',
      returned: 'Your order return has been recorded.',
    }
    const statusLabel = statusLabels[historyEntry.status] || historyEntry.status
    const statusMessage = statusMessages[historyEntry.status] ||
      `Your order status is now ${statusLabel}.`
    const trackingPath = order.user
      ? `/orders/${encodeURIComponent(String(order._id || order.id))}`
      : '/track-order'
    const trackingUrl = new URL(
      trackingPath,
      config.clientUrl || 'http://localhost:5173',
    ).toString()
    const note = String(historyEntry.note || '')
    const updatedAt = new Date(historyEntry.at).toLocaleString('en-BD', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Dhaka',
    })
    const productNames = (order.items || [])
      .map((item) => `${item.productName} × ${item.quantity}`)
      .join(', ')
    const paymentNote = order.paymentMethod === 'cod' &&
      historyEntry.status === 'delivered'
      ? `Cash payment has been collected and confirmed for order ${orderNumber}.`
      : ''

    await sendMail({
        to,
        subject: `BazaarBD order ${orderNumber}: ${statusLabel}`,
        text: [
          `Hello ${customerName},`,
          statusMessage,
          `Order: ${orderNumber}`,
          `Product(s): ${productNames || 'Your order items'}`,
          `Status: ${statusLabel}`,
          `Updated: ${updatedAt} (Bangladesh time)`,
          paymentNote,
          note ? `Admin note: ${note}` : '',
          `Track your order: ${trackingUrl}`,
        ].filter(Boolean).join('\n\n'),
        html: emailLayout({
          preheader: `Order ${orderNumber}: ${statusLabel}`,
          eyebrow: 'Order update',
          title: statusLabel,
          content: `
            <p style="margin:0 0 16px;color:#334155;font-size:15px;line-height:1.7">Hello ${escapeHtml(customerName)}, ${escapeHtml(statusMessage)}</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px">
              <tr><td style="padding:11px 0;border-bottom:1px solid #e2e8f0;color:#64748b">Order</td><td style="padding:11px 0;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:bold">${escapeHtml(orderNumber)}</td></tr>
              <tr><td style="padding:11px 0;border-bottom:1px solid #e2e8f0;color:#64748b">Products</td><td style="padding:11px 0;border-bottom:1px solid #e2e8f0;text-align:right">${escapeHtml(productNames || 'Your order items')}</td></tr>
              <tr><td style="padding:11px 0;color:#64748b">Updated</td><td style="padding:11px 0;text-align:right">${escapeHtml(updatedAt)} (Bangladesh time)</td></tr>
            </table>
            ${paymentNote ? `<p style="margin:18px 0 0;padding:14px;border-radius:12px;background:#ecfdf5;color:#065f46;font-size:13px;line-height:1.6">${escapeHtml(paymentNote)}</p>` : ''}
            ${note ? `<div style="margin-top:18px;padding:14px;border-left:3px solid #10b981;border-radius:0 12px 12px 0;background:#f0fdf4"><strong style="color:#065f46">Order note</strong><p style="margin:6px 0 0;color:#334155;font-size:13px;line-height:1.6">${escapeHtml(note)}</p></div>` : ''}
            <p style="margin:24px 0 0"><a href="${escapeHtml(trackingUrl)}" style="display:inline-block;background:#047857;color:#ffffff;text-decoration:none;padding:13px 20px;border-radius:12px;font-weight:bold">Track your order</a></p>
          `,
        }),
    })
  }

  return {
    sendVerificationEmail,
    sendPasswordResetOtpEmail,
    sendOrderReceiptEmail,
    sendOrderCompletionReceiptEmail,
    sendOrderStatusEmail,
  }
}

export const emailService = createEmailService()
