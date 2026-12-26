import { connectDatabase, disconnectDatabase } from '../config/db.js'
import Review from '../models/Review.js'

const ORDER_SCOPED_INDEX = { product: 1, user: 1, order: 1 }
const LEGACY_INDEX = { product: 1, user: 1 }

function hasKeyPattern(index, expected) {
  const entries = Object.entries(index.key || {})
  const expectedEntries = Object.entries(expected)
  return entries.length === expectedEntries.length &&
    expectedEntries.every(([key, direction], position) =>
      entries[position]?.[0] === key &&
      entries[position]?.[1] === direction,
    )
}

export async function migrateReviewIndexes({ ReviewModel = Review } = {}) {
  const collection = ReviewModel.collection
  const indexes = await collection.indexes()
  const duplicates = await collection.aggregate([
    {
      $group: {
        _id: {
          product: '$product',
          user: '$user',
          order: '$order',
        },
        count: { $sum: 1 },
      },
    },
    { $match: { count: { $gt: 1 } } },
    { $limit: 1 },
  ]).toArray()

  if (duplicates.length > 0) {
    throw new Error(
      'Duplicate product/user/order reviews exist; resolve them before migrating review indexes',
    )
  }

  const scopedIndex = indexes.find((index) =>
    hasKeyPattern(index, ORDER_SCOPED_INDEX) && index.unique,
  )
  if (!scopedIndex) {
    const conflictingIndex = indexes.find((index) =>
      hasKeyPattern(index, ORDER_SCOPED_INDEX),
    )
    if (conflictingIndex) {
      throw new Error(
        'A non-unique product/user/order index conflicts with the review migration',
      )
    }
    await collection.createIndex(ORDER_SCOPED_INDEX, { unique: true })
  }

  const legacyIndexes = indexes.filter((index) =>
    hasKeyPattern(index, LEGACY_INDEX) && index.unique,
  )
  for (const index of legacyIndexes) {
    await collection.dropIndex(index.name)
  }

  return { createdScopedIndex: !scopedIndex, droppedLegacyIndexes: legacyIndexes.length }
}

async function main() {
  await connectDatabase()
  try {
    const result = await migrateReviewIndexes()
    console.info(
      `Review indexes migrated; scoped index created: ${result.createdScopedIndex}, legacy unique indexes removed: ${result.droppedLegacyIndexes}`,
    )
  } finally {
    await disconnectDatabase()
  }
}

if (process.argv[1]?.endsWith('migrateReviewIndexes.js')) {
  main().catch((error) => {
    console.error('Review index migration failed:', error.message)
    process.exitCode = 1
  })
}
