import mongoose from 'mongoose'

const emailVerificationTokenSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    deliveryStatus: {
      type: String,
      enum: ['pending', 'sent', 'failed'],
      default: 'pending',
      required: true,
    },
    attempts: { type: Number, default: 0, required: true },
    sentAt: Date,
    usedAt: Date,
  },
  { timestamps: true },
)

emailVerificationTokenSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 },
)
emailVerificationTokenSchema.index(
  { user: 1 },
  { unique: true, partialFilterExpression: { usedAt: null } },
)

export default mongoose.model(
  'EmailVerificationToken',
  emailVerificationTokenSchema,
)
