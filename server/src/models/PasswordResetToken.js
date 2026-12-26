import mongoose from 'mongoose'

const passwordResetTokenSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tokenHash: { type: String, required: true, unique: true },
    purpose: {
      type: String,
      enum: ['otp', 'authorization'],
      default: 'otp',
      required: true,
    },
    attempts: { type: Number, min: 0, max: 5, default: 0, required: true },
    sentAt: Date,
    deliveryStatus: {
      type: String,
      enum: ['pending', 'sent', 'failed'],
      default: 'pending',
      required: true,
    },
    expiresAt: { type: Date, required: true },
    usedAt: Date,
  },
  { timestamps: true },
)

passwordResetTokenSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 },
)

export default mongoose.model('PasswordResetToken', passwordResetTokenSchema)
