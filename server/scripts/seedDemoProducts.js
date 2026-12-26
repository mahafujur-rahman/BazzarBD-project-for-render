import 'dotenv/config'
import Category from '../src/models/Category.js'
import Product from '../src/models/Product.js'
import {
  connectDatabase,
  disconnectDatabase,
} from '../src/config/db.js'

const categories = [
  {
    name: 'Electronics',
    slug: 'electronics',
    description: 'Phones, accessories and everyday electronics.',
    products: [
      'Wireless Earbuds',
      'Smartphone',
      'Bluetooth Speaker',
      'Smart Watch',
      'Portable Charger',
      'USB-C Hub',
      'Wireless Mouse',
      'Mechanical Keyboard',
      'HD Webcam',
      'Power Bank',
    ],
  },
  {
    name: 'Fashion',
    slug: 'fashion',
    description: 'Modern clothing and accessories.',
    products: [
      'Classic T-Shirt',
      'Casual Shirt',
      'Denim Jeans',
      'Summer Dress',
      'Leather Belt',
      'Sneakers',
      'Winter Jacket',
      'Formal Trousers',
      'Handbag',
      'Sunglasses',
    ],
  },
  {
    name: 'Home & Living',
    slug: 'home-living',
    description: 'Home decor and everyday living products.',
    products: [
      'Table Lamp',
      'Decorative Cushion',
      'Ceramic Vase',
      'Wall Clock',
      'Bedside Organizer',
      'Storage Basket',
      'Kitchen Rack',
      'Curtains',
      'Dinner Set',
      'Indoor Planter',
    ],
  },
  {
    name: 'Beauty',
    slug: 'beauty',
    description: 'Skincare, haircare and beauty essentials.',
    products: [
      'Face Wash',
      'Moisturizing Cream',
      'Sunscreen',
      'Hair Oil',
      'Lip Balm',
      'Body Lotion',
      'Face Serum',
      'Nail Polish',
      'Makeup Kit',
      'Perfume',
    ],
  },
  {
    name: 'Groceries',
    slug: 'groceries',
    description: 'Daily grocery and pantry products.',
    products: [
      'Basmati Rice',
      'Mustard Oil',
      'Red Lentils',
      'Wheat Flour',
      'Honey',
      'Green Tea',
      'Instant Coffee',
      'Sugar',
      'Mixed Spices',
      'Breakfast Cereal',
    ],
  },
  {
    name: 'Sports',
    slug: 'sports',
    description: 'Fitness and sports equipment.',
    products: [
      'Yoga Mat',
      'Dumbbell Set',
      'Resistance Bands',
      'Jump Rope',
      'Running Shoes',
      'Sports Bottle',
      'Gym Gloves',
      'Fitness Tracker',
      'Football',
      'Cricket Bat',
    ],
  },
  {
    name: 'Books',
    slug: 'books',
    description: 'Books for learning and entertainment.',
    products: [
      'Fiction Novel',
      'Self Improvement Book',
      'Business Guide',
      'Cookbook',
      'Children Storybook',
      'History Book',
      'Science Book',
      'Travel Guide',
      'Poetry Collection',
      'Exam Preparation Book',
    ],
  },
  {
    name: 'Toys',
    slug: 'toys',
    description: 'Toys and games for children.',
    products: [
      'Building Blocks',
      'Remote Control Car',
      'Board Game',
      'Stuffed Toy',
      'Educational Puzzle',
      'Art Set',
      'Toy Kitchen',
      'Action Figure',
      'Musical Toy',
      'Outdoor Ball',
    ],
  },
  {
    name: 'Automotive',
    slug: 'automotive',
    description: 'Car and motorcycle accessories.',
    products: [
      'Car Phone Holder',
      'Car Air Freshener',
      'Seat Cushion',
      'Car Vacuum Cleaner',
      'Tyre Pressure Gauge',
      'Motorcycle Helmet',
      'Bike Lock',
      'Emergency Tool Kit',
      'Car Floor Mats',
      'Windshield Cleaner',
    ],
  },
  {
    name: 'Health',
    slug: 'health',
    description: 'Health and personal care essentials.',
    products: [
      'Digital Thermometer',
      'Blood Pressure Monitor',
      'First Aid Kit',
      'Hand Sanitizer',
      'Face Masks',
      'Vitamin C Tablets',
      'Pain Relief Balm',
      'Orthopedic Pillow',
      'Steam Inhaler',
      'Health Scale',
    ],
  },
]

function productPayload(category, productName, index) {
  const slug = `${category.slug}-${productName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')}-${index}`
  const sku = `DEMO-${category.slug
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')}-${String(index).padStart(3, '0')}`
  const price = 300 + ((index * 137) % 4700)
  const stockOnHand = 5 + ((index * 11) % 95)
  const reservedQty = index % 7 === 0 ? 2 : 0
  const imageNumber = (index * 7) % 100

  return {
    name: `${productName} Demo ${String(index).padStart(2, '0')}`,
    slug,
    description: `${productName} demo product for testing the Bangladesh e-commerce storefront.`,
    shortDescription: `Demo ${productName.toLowerCase()} with test inventory.`,
    category: category.id,
    brand: 'Demo Brand',
    images: [
      {
        url: `https://picsum.photos/seed/${slug}/900/900`,
        publicId: `demo/products/${slug}`,
        alt: productName,
        isPrimary: true,
        sortOrder: 0,
      },
    ],
    variants: [
      {
        sku,
        attributes: [
          { name: 'Model', value: `Demo ${String(index).padStart(2, '0')}` },
        ],
        price,
        compareAtPrice: price + 200,
        stockOnHand,
        reservedQty,
        lowStockThreshold: 5,
        isActive: true,
      },
    ],
    status: 'active',
    isFeatured: index % 10 === 0,
    rating: {
      average: 0,
      count: 0,
      distribution: [0, 0, 0, 0, 0],
    },
    seo: {
      title: `${productName} Demo`,
      description: `Demo ${productName.toLowerCase()} product.`,
      keywords: [category.name, productName, 'demo'],
    },
    deletedAt: null,
  }
}

async function seedDemoProducts() {
  await connectDatabase()

  const categoryOperations = categories.map((category, index) => ({
    updateOne: {
      filter: { slug: category.slug },
      update: {
        $set: {
          name: category.name,
          slug: category.slug,
          description: category.description,
          image: {
            url: `https://picsum.photos/seed/${category.slug}/600/600`,
            publicId: `demo/categories/${category.slug}`,
          },
          parentCategory: null,
          sortOrder: index,
          status: 'active',
          deletedAt: null,
        },
      },
      upsert: true,
    },
  }))
  await Category.bulkWrite(categoryOperations)

  const storedCategories = await Category.find({
    slug: { $in: categories.map((category) => category.slug) },
  }).lean()
  const categoryMap = new Map(
    storedCategories.map((category) => [category.slug, category]),
  )

  const products = []
  let productIndex = 1
  for (const category of categories) {
    const storedCategory = categoryMap.get(category.slug)
    for (const productName of category.products) {
      const payload = productPayload(
        {
          ...category,
          id: storedCategory._id,
        },
        productName,
        productIndex,
      )
      products.push(payload)
      productIndex += 1
    }
  }

  await Product.bulkWrite(
    products.map((product) => ({
      updateOne: {
        filter: { slug: product.slug },
        update: { $set: product },
        upsert: true,
      },
    })),
  )

  console.log(`Seeded ${products.length} demo products`)
}

seedDemoProducts()
  .catch((error) => {
    console.error(`Demo product seed failed: ${error.message}`)
    process.exitCode = 1
  })
  .finally(async () => {
    await disconnectDatabase()
  })
