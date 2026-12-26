import PDFDocument from 'pdfkit'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const bengaliFont = require.resolve(
  '@fontsource/noto-sans-bengali/files/noto-sans-bengali-bengali-400-normal.woff',
)
const latinFont = require.resolve(
  '@fontsource/noto-sans-bengali/files/noto-sans-bengali-latin-400-normal.woff',
)

const PAGE_MARGIN = 48
const BENGALI_CHARACTERS = /[\u0980-\u09ff]/

function fontFor(text) {
  return BENGALI_CHARACTERS.test(text) ? 'ReceiptBengali' : 'ReceiptLatin'
}

function textLines(document, text, maxWidth, fontSize) {
  const normalizedText = String(text || '').replace(/\s+/gu, ' ').trim()
  const segments = normalizedText.match(/[\u0980-\u09ff]+|[^\u0980-\u09ff]+/gu) || ['']
  const lines = []
  let line = []
  let lineWidth = 0

  for (const segment of segments) {
    const tokens = segment.match(/\s+|[^\s]+/gu) || []
    for (const token of tokens) {
      const font = fontFor(token)
      document.font(font).fontSize(fontSize)
      const width = document.widthOfString(token)
      const whitespace = /^\s+$/u.test(token)

      if (!whitespace && line.length && lineWidth + width > maxWidth) {
        lines.push(line)
        line = []
        lineWidth = 0
      }
      if (whitespace && !line.length) continue

      const previous = line[line.length - 1]
      if (previous?.font === font) {
        previous.text += token
        previous.width += width
      } else {
        line.push({ text: token, font, width })
      }
      lineWidth += width
    }
  }

  if (line.length || !lines.length) lines.push(line)
  return lines
}

function drawRichText(document, text, x, y, width, fontSize, color = '#1e293b') {
  const lines = textLines(document, text, width, fontSize)
  const lineHeight = fontSize * 1.45
  lines.forEach((line, lineIndex) => {
    let cursorX = x
    const lineY = y + lineIndex * lineHeight
    for (const run of line) {
      document
        .font(run.font)
        .fontSize(fontSize)
        .fillColor(color)
        .text(run.text, cursorX, lineY, { lineBreak: false })
      cursorX += run.width
    }
  })
  return y + lines.length * lineHeight
}

function money(amount) {
  return `BDT ${Number(amount || 0).toLocaleString('en-US')}`
}

function dateInDhaka(value) {
  return new Intl.DateTimeFormat('en-BD', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Dhaka',
  }).format(new Date(value))
}

function addPageHeader(document, order) {
  document
    .font('Helvetica-Bold')
    .fontSize(13)
    .fillColor('#047857')
    .text('BazaarBD', PAGE_MARGIN, PAGE_MARGIN - 8)
  document
    .font('Helvetica')
    .fontSize(9)
    .fillColor('#64748b')
    .text(`Order ${order.orderNumber}`, PAGE_MARGIN, PAGE_MARGIN + 10)
  return PAGE_MARGIN + 38
}

export function createOrderReceiptPdf(order) {
  return new Promise((resolve, reject) => {
    const document = new PDFDocument({
      size: 'A4',
      margin: PAGE_MARGIN,
      compress: false,
    })
    const chunks = []

    document.registerFont('ReceiptBengali', bengaliFont)
    document.registerFont('ReceiptLatin', latinFont)
    document.on('data', (chunk) => chunks.push(chunk))
    document.once('error', reject)
    document.once('end', () => resolve(Buffer.concat(chunks)))

    try {
      const pageWidth = document.page.width - PAGE_MARGIN * 2
      let y = PAGE_MARGIN
      document
        .roundedRect(PAGE_MARGIN, y, pageWidth, 86, 14)
        .fill('#ecfdf5')
      document
        .font('Helvetica-Bold')
        .fontSize(22)
        .fillColor('#065f46')
        .text('BazaarBD', PAGE_MARGIN + 20, y + 15)
      document
        .font('Helvetica-Bold')
        .fontSize(13)
        .fillColor('#0f172a')
        .text('Order receipt', PAGE_MARGIN + 20, y + 47)
      document
        .font('Helvetica')
        .fontSize(9)
        .fillColor('#475569')
        .text(`Order: ${order.orderNumber}`, PAGE_MARGIN + 300, y + 20)
        .text(`Date: ${dateInDhaka(order.createdAt || Date.now())}`, PAGE_MARGIN + 300, y + 38)
      y += 108

      const paymentStatus = String(order.paymentStatus || 'pending').toUpperCase()
      y = drawRichText(
        document,
        `Payment method: ${String(order.paymentMethod || '').toUpperCase()}    Payment status: ${paymentStatus}`,
        PAGE_MARGIN,
        y,
        pageWidth,
        10,
        paymentStatus === 'PAID' ? '#047857' : '#b45309',
      ) + 5
      y = drawRichText(
        document,
        paymentStatus === 'PAID'
          ? 'Payment has been confirmed for this order.'
          : 'This confirms order placement only. It is not proof of payment.',
        PAGE_MARGIN,
        y,
        pageWidth,
        9,
        '#64748b',
      ) + 16
      y = drawRichText(
        document,
        `Order status: ${String(order.orderStatus || 'pending').replace(/_/g, ' ').toUpperCase()}`,
        PAGE_MARGIN,
        y,
        pageWidth,
        9,
        '#047857',
      ) + 4
      if (order.completedAt) {
        y = drawRichText(
          document,
          `Completed: ${dateInDhaka(order.completedAt)} (Bangladesh time)`,
          PAGE_MARGIN,
          y,
          pageWidth,
          9,
          '#64748b',
        ) + 12
      }

      document
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor('#0f172a')
        .text('Deliver to', PAGE_MARGIN, y)
      y += 19
      for (const value of [
        order.shippingAddress?.recipientName,
        order.customerSnapshot?.email,
        order.shippingAddress?.phone,
        [
          order.shippingAddress?.area,
          order.shippingAddress?.upazila,
          order.shippingAddress?.district,
          order.shippingAddress?.division,
        ].filter(Boolean).join(', '),
        order.shippingAddress?.fullAddress,
      ].filter(Boolean)) {
        y = drawRichText(document, value, PAGE_MARGIN, y, pageWidth, 9) + 2
      }
      y += 13

      document
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor('#0f172a')
        .text('Items', PAGE_MARGIN, y)
      y += 20

      const amountX = PAGE_MARGIN + pageWidth - 116
      for (const item of order.items || []) {
        const lines = textLines(
          document,
          item.productName,
          amountX - PAGE_MARGIN - 16,
          10,
        )
        const rowHeight = Math.max(42, lines.length * 14.5 + 22)
        if (y + rowHeight > document.page.height - PAGE_MARGIN) {
          document.addPage()
          y = addPageHeader(document, order)
        }

        const rowStartY = y
        y = drawRichText(
          document,
          item.productName,
          PAGE_MARGIN,
          y,
          amountX - PAGE_MARGIN - 16,
          10,
          '#0f172a',
        )
        document
          .font('Helvetica')
          .fontSize(8)
          .fillColor('#64748b')
          .text(
            `SKU ${item.sku} | Qty ${item.quantity} | Unit ${money(item.unitPrice)}`,
            PAGE_MARGIN,
            y,
            { width: amountX - PAGE_MARGIN - 16 },
          )
        document
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor('#0f172a')
          .text(money(item.lineTotal), amountX, rowStartY, {
            width: 116,
            align: 'right',
          })
        y += 28
        document
          .moveTo(PAGE_MARGIN, y)
          .lineTo(PAGE_MARGIN + pageWidth, y)
          .strokeColor('#e2e8f0')
          .stroke()
        y += 9
      }

      const totals = [
        ['Subtotal', order.pricing?.subtotal],
        ['Discount', -(order.pricing?.discount || 0)],
        ['Delivery', order.pricing?.deliveryFee],
        ['Tax', order.pricing?.tax],
      ]
      const totalHeight = totals.length * 19 + 40
      if (y + totalHeight > document.page.height - PAGE_MARGIN) {
        document.addPage()
        y = addPageHeader(document, order)
      }
      for (const [label, amount] of totals) {
        const numericAmount = Number(amount || 0)
        const formattedAmount = numericAmount < 0
          ? `- ${money(Math.abs(numericAmount))}`
          : money(numericAmount)
        document
          .font('Helvetica')
          .fontSize(9)
          .fillColor('#475569')
          .text(label, amountX - 70, y, { width: 70 })
          .text(formattedAmount, amountX, y, {
            width: 116,
            align: 'right',
          })
        y += 18
      }
      document
        .moveTo(amountX, y + 2)
        .lineTo(PAGE_MARGIN + pageWidth, y + 2)
        .strokeColor('#94a3b8')
        .stroke()
      y += 11
      document
        .font('Helvetica-Bold')
        .fontSize(12)
        .fillColor('#065f46')
        .text('Order total', amountX - 70, y, { width: 70 })
        .text(money(order.pricing?.grandTotal), amountX, y, {
          width: 116,
          align: 'right',
        })

      document.end()
    } catch (error) {
      document.destroy(error)
    }
  })
}
