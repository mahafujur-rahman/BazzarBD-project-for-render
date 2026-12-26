import mongoose from 'mongoose'

const addressSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, default: '' },
    recipientName: { type: String, required: true, trim: true },
    phone: { type: String, required: true },
    division: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    upazila: { type: String, required: true, trim: true },
    area: { type: String, required: true, trim: true },
    postalCode: { type: String, trim: true, default: '' },
    fullAddress: { type: String, required: true, trim: true },
    deliveryInstructions: { type: String, trim: true, default: '' },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true },
)

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true, default: null },
    phone: { type: String, trim: true, default: null },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['customer', 'admin'],
      default: 'customer',
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'blocked'],
      default: 'active',
      required: true,
    },
    avatar: String,
    addresses: { type: [addressSchema], default: [] },
    emailVerified: { type: Boolean, default: false },
    phoneVerified: { type: Boolean, default: false },
    passwordResetOtpSentAt: { type: Date, select: false },
    lastLoginAt: Date,
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
)

userSchema.pre('validate', function validateIdentity() {
  if (this.role === 'customer' && !this.email) {
    this.invalidate('email', 'Customer email is required')
  } else if (!this.email && !this.phone) {
    this.invalidate('email', 'Email or phone is required')
  }
  if (this.addresses.length > 10) {
    this.invalidate('addresses', 'A customer can save at most 10 addresses')
  }
})

userSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { email: { $type: 'string' } } },
)
userSchema.index(
  { phone: 1 },
  { unique: true, partialFilterExpression: { phone: { $type: 'string' } } },
)

export default mongoose.model('User', userSchema)
