import mongoose from 'mongoose'
import { connectDatabase, disconnectDatabase } from '../config/db.js'
import Order from '../models/Order.js'

const LEGACY_COLLECTION = 'deliveryzones'
const LEGACY_ORDER_FILTER = {
  $or: [
    { deliveryZone: { $exists: true } },
    { 'deliverySnapshot.name': { $exists: true } },
  ],
}
const LEGACY_ORDER_FIELDS = {
  deliveryZone: '',
  'deliverySnapshot.name': '',
}

export async function migrateDeliveryZoneData({
  OrderModel = Order,
  database = mongoose.connection.db,
  apply = false,
} = {}) {
  if (!database) throw new Error('Database connection is unavailable')

  const [ordersWithLegacyFields, legacyCollectionExists] = await Promise.all([
    OrderModel.countDocuments(LEGACY_ORDER_FILTER),
    database.listCollections({ name: LEGACY_COLLECTION }).hasNext(),
  ])
  const legacyZoneDocuments = legacyCollectionExists
    ? await database.collection(LEGACY_COLLECTION).countDocuments()
    : 0

  if (!apply) {
    return {
      dryRun: true,
      ordersWithLegacyFields,
      legacyZoneDocuments,
    }
  }

  const updateResult = await OrderModel.collection.updateMany(
    LEGACY_ORDER_FILTER,
    { $unset: LEGACY_ORDER_FIELDS },
  )
  const remainingOrders = await OrderModel.countDocuments(LEGACY_ORDER_FILTER)
  if (remainingOrders !== 0) {
    throw new Error('Legacy delivery fields remain on orders; collection was not dropped')
  }

  if (legacyCollectionExists) {
    await database.dropCollection(LEGACY_COLLECTION)
  }

  return {
    dryRun: false,
    ordersUpdated: updateResult.modifiedCount,
    legacyZoneDocumentsDropped: legacyZoneDocuments,
  }
}

async function main() {
  await connectDatabase()
  try {
    const result = await migrateDeliveryZoneData({
      apply: process.argv.includes('--apply'),
    })
    console.info(JSON.stringify(result))
    if (result.dryRun) {
      console.info('No data changed. Re-run with --apply to remove legacy Delivery Zone data.')
    }
  } finally {
    await disconnectDatabase()
  }
}

if (process.argv[1]?.endsWith('migrateDeliveryZones.js')) {
  main().catch((error) => {
    console.error('Delivery Zone migration failed:', error.message)
    process.exitCode = 1
  })
}
