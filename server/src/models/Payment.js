import mongoose from 'mongoose'

const paymentSchema = new mongoose.Schema(
  {
    recordType: {
      type: String,
      enum: ['payment', 'refund'],
      default: 'payment',
      index: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    refundOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
    },
    gateway: {
      type: String,
      enum: ['sslcommerz', 'cod'],
      required: true,
    },
    transactionId: {
      type: String,
      required: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
    },
    attemptNumber: { type: Number, required: true, min: 1 },
    retryOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
    },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'BDT', required: true },
    status: {
      type: String,
      enum: ['pending', 'processing', 'paid', 'failed', 'cancelled', 'refunded'],
      default: 'pending',
    },
    verificationStatus: {
      type: String,
      enum: ['unverified', 'verified', 'mismatch', 'failed'],
      default: 'unverified',
    },
    reconciliationStatus: {
      type: String,
      enum: ['none', 'manual_review', 'resolved'],
      default: 'none',
    },
    reconciliationNote: String,
    reconciledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reconciledAt: Date,
    gatewayResponse: mongoose.Schema.Types.Mixed,
    gatewaySessionKey: String,
    failureReason: String,
    paidAt: Date,
    refundedAt: Date,
    refundStatus: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: null,
    },
    refundRequestedAt: Date,
    refundReason: String,
  },
  { timestamps: true },
)

paymentSchema.index({ order: 1, attemptNumber: 1 }, { unique: true })
paymentSchema.index(
  { transactionId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      recordType: { $in: ['payment', null] },
    },
  },
)
paymentSchema.index(
  { refundOf: 1 },
  {
    unique: true,
    partialFilterExpression: { recordType: 'refund' },
  },
)

export default mongoose.model('Payment', paymentSchema)
