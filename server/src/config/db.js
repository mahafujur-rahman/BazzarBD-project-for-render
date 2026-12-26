import mongoose from 'mongoose'
import { env } from './env.js'
import Payment from '../models/Payment.js'
import InventoryMovement from '../models/InventoryMovement.js'

export async function connectDatabase({
  mongooseInstance = mongoose,
  mongoUri = env.mongoUri,
  PaymentModel = Payment,
  InventoryMovementModel = InventoryMovement,
} = {}) {
  mongooseInstance.set('strictQuery', true)
  await mongooseInstance.connect(mongoUri)
  await PaymentModel.syncIndexes()
  await InventoryMovementModel.syncIndexes()
}

export async function disconnectDatabase({
  mongooseInstance = mongoose,
} = {}) {
  await mongooseInstance.disconnect()
}

export function isDatabaseReady({ mongooseInstance = mongoose } = {}) {
  return mongooseInstance.connection.readyState === 1
}
