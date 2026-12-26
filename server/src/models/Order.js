import mongoose from 'mongoose'

const addressSchema = new mongoose.Schema(
  {
    recipientName: String,
    phone: String,
    email: String,
    division: String,
    district: String,
    upazila: String,
    area: String,
    postalCode: String,
    fullAddress: String,
    deliveryInstructions: String,
  },
  { _id: false },
)

const itemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    productName: { type: String, required: true },
    productSlug: { type: String, required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, required: true },
    sku: { type: String, required: true },
    attributes: [{ name: String, value: String }],
    image: { url: String, publicId: String },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
)

const statusHistorySchema = new mongoose.Schema(
  {
    previousStatus: { type: String, default: null },
    status: { type: String, required: true },
    actor: { type: String, required: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    note: { type: String, default: '' },
    at: { type: Date, default: Date.now },
    notificationStatus: {
      type: String,
      enum: ['not_required', 'pending', 'sent', 'failed'],
      default: 'not_required',
    },
    notificationSentAt: Date,
    notificationError: { type: String, default: '' },
  },
)

const couponSnapshotSchema = new mongoose.Schema(
  {
    code: String,
    type: { type: String },
    value: Number,
    maximumDiscount: Number,
    discount: Number,
  },
  { _id: false },
)

const returnRequestSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['requested', 'approved', 'rejected'],
    },
    reason: { type: String, default: '' },
    requestedAt: Date,
    reviewedAt: Date,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewNote: { type: String, default: '' },
  },
  { _id: false },
)

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    customerSnapshot: {
      name: String,
      email: String,
      phone: String,
    },
    guestAccessTokenHash: { type: String, default: null, select: false },
    items: { type: [itemSchema], required: true },
    shippingAddress: { type: addressSchema, required: true },
    pricing: {
      subtotal: { type: Number, required: true, min: 0 },
      deliveryFee: { type: Number, required: true, min: 0 },
      discount: { type: Number, required: true, min: 0, default: 0 },
      tax: { type: Number, required: true, min: 0, default: 0 },
      grandTotal: { type: Number, required: true, min: 0 },
      currency: { type: String, default: 'BDT' },
    },
    couponSnapshot: {
      type: couponSnapshotSchema,
      default: null,
    },
    paymentMethod: {
      type: String,
      enum: ['cod', 'sslcommerz'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
    },
    receiptEmailStatus: {
      type: String,
      enum: ['pending', 'sent', 'failed'],
      default: 'pending',
    },
    receiptEmailSentAt: Date,
    completionReceiptEmailStatus: {
      type: String,
      enum: ['not_required', 'pending', 'sent', 'failed'],
      default: 'not_required',
    },
    completionReceiptEmailSentAt: Date,
    completionReceiptEmailError: { type: String, default: '' },
    cashCollection: {
      collectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      collectedAt: Date,
      note: String,
    },
    orderStatus: {
      type: String,
      enum: [
        'pending',
        'confirmed',
        'processing',
        'shipped',
        'out_for_delivery',
        'delivered',
        'completed',
        'cancelled',
        'returned',
      ],
      default: 'pending',
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
    tracking: {
      carrier: String,
      trackingNumber: String,
      updatedAt: Date,
    },
    stockReservationStatus: {
      type: String,
      enum: ['reserved', 'released', 'committed'],
      default: 'reserved',
    },
    reservationExpiresAt: Date,
    deliverySnapshot: {
      charge: Number,
      estimatedDaysMin: Number,
      estimatedDaysMax: Number,
    },
    cancelledAt: Date,
    deliveredAt: Date,
    completedAt: Date,
    returnedAt: Date,
    returnRequest: {
      type: returnRequestSchema,
      default: null,
    },
  },
  { timestamps: true },
)

orderSchema.index({ user: 1, createdAt: -1 })
orderSchema.index({ guestAccessTokenHash: 1 })

export default mongoose.model('Order', orderSchema)
