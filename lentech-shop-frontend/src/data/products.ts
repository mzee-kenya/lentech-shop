export type ProductCategory =
  | 'Electronics'
  | 'Fashion'
  | 'Home & Living'
  | 'Beauty'
  | 'Sports'
  | 'Accessories'

export interface StoreProduct {
  id: string
  name: string
  category: ProductCategory
  categoryLabel: string
  description: string
  price: number
  previousPrice?: number
  rating: number
  reviews: number
  image: string
  gallery: string[]
  stock: number
  popularity: number
  createdAt: string
  badge?: string
  specifications: { label: string; value: string }[]
}

const image = (id: string, width = 900) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`

export const productCategories: ProductCategory[] = [
  'Electronics',
  'Fashion',
  'Home & Living',
  'Beauty',
  'Sports',
  'Accessories',
]

export const products: StoreProduct[] = [
  {
    id: 'studio-headphones',
    name: 'Studio Wireless Headphones',
    category: 'Electronics',
    categoryLabel: 'Audio & electronics',
    description:
      'Settle into your own soundtrack. These comfortable wireless headphones bring rich, balanced sound and all-day listening to your everyday routine.',
    price: 7490,
    previousPrice: 9990,
    rating: 4.8,
    reviews: 124,
    image: image('photo-1505740420928-5e560c06d30e'),
    gallery: [
      image('photo-1505740420928-5e560c06d30e', 1200),
      image('photo-1546435770-a3e426bf472b', 1200),
      image('photo-1484704849700-f032a568e944', 1200),
    ],
    stock: 18,
    popularity: 96,
    createdAt: '2026-10-25',
    badge: 'Bestseller',
    specifications: [
      { label: 'Connection', value: 'Bluetooth wireless' },
      { label: 'Listening time', value: 'Up to 30 hours' },
      { label: 'Colour', value: 'Midnight black' },
      { label: 'In the box', value: 'Headphones, charging cable, carry pouch' },
    ],
  },
  {
    id: 'everyday-smartwatch',
    name: 'Everyday Smartwatch',
    category: 'Accessories',
    categoryLabel: 'Accessories',
    description:
      'A clean, versatile everyday watch with a bright touch display, activity tracking and a comfortable strap that goes from your morning walk to your evening plans.',
    price: 5890,
    rating: 4.7,
    reviews: 86,
    image: image('photo-1523275335684-37898b6baf30'),
    gallery: [
      image('photo-1523275335684-37898b6baf30', 1200),
      image('photo-1524805444758-089113d48a6d', 1200),
    ],
    stock: 24,
    popularity: 82,
    createdAt: '2026-10-30',
    specifications: [
      { label: 'Display', value: 'Full-colour touch display' },
      { label: 'Features', value: 'Activity and sleep tracking' },
      { label: 'Water resistance', value: 'Everyday splash resistant' },
      { label: 'Strap', value: 'Adjustable silicone' },
    ],
  },
  {
    id: 'lightwood-stool',
    name: 'Lightwood Accent Stool',
    category: 'Home & Living',
    categoryLabel: 'Home & living',
    description:
      'Bring a little warmth into your space with a simple, versatile accent stool. Its light wood finish makes an easy fit beside a reading chair or in a quiet corner.',
    price: 18450,
    previousPrice: 21900,
    rating: 4.9,
    reviews: 52,
    image: image('photo-1503602642458-232111445657'),
    gallery: [
      image('photo-1503602642458-232111445657', 1200),
      image('photo-1499933374294-4584851497cc', 1200),
    ],
    stock: 7,
    popularity: 72,
    createdAt: '2026-10-21',
    badge: 'Just reduced',
    specifications: [
      { label: 'Material', value: 'Solid wood and woven seat' },
      { label: 'Finish', value: 'Natural light wood' },
      { label: 'Assembly', value: 'Simple home assembly' },
      { label: 'Use', value: 'Indoor' },
    ],
  },
  {
    id: 'move-light-sneakers',
    name: 'Move Light Everyday Sneakers',
    category: 'Fashion',
    categoryLabel: 'Fashion & footwear',
    description:
      'Lightweight, easy-to-style sneakers made for busy days. A cushioned sole and breathable upper keep every step comfortable.',
    price: 6790,
    rating: 4.6,
    reviews: 93,
    image: image('photo-1542291026-7eec264c27ff'),
    gallery: [
      image('photo-1542291026-7eec264c27ff', 1200),
      image('photo-1495555961986-6d4c1ecb7be3', 1200),
    ],
    stock: 15,
    popularity: 88,
    createdAt: '2026-10-18',
    specifications: [
      { label: 'Upper', value: 'Breathable knit fabric' },
      { label: 'Sole', value: 'Flexible cushioned rubber' },
      { label: 'Fit', value: 'Everyday regular fit' },
      { label: 'Colour', value: 'Coral red' },
    ],
  },
  {
    id: 'daily-skin-set',
    name: 'Daily Glow Skincare Set',
    category: 'Beauty',
    categoryLabel: 'Beauty & personal care',
    description:
      'A gentle three-step routine with a cleanser, hydrating serum and daily moisturiser to keep your skin feeling fresh and comfortable.',
    price: 4250,
    previousPrice: 5100,
    rating: 4.8,
    reviews: 67,
    image: image('photo-1596462502278-27bfdc403348'),
    gallery: [
      image('photo-1596462502278-27bfdc403348', 1200),
      image('photo-1556229010-6c3f2c9ca5f8', 1200),
    ],
    stock: 32,
    popularity: 74,
    createdAt: '2026-10-27',
    badge: 'Good value',
    specifications: [
      { label: 'Set includes', value: 'Cleanser, serum and moisturiser' },
      { label: 'Skin feel', value: 'Gentle daily hydration' },
      { label: 'Routine', value: 'Morning and evening' },
      { label: 'Size', value: '3 travel-friendly bottles' },
    ],
  },
  {
    id: 'active-yoga-mat',
    name: 'Everyday Comfort Yoga Mat',
    category: 'Sports',
    categoryLabel: 'Sports & outdoors',
    description:
      'A supportive, easy-to-roll mat for stretching, yoga and home workouts. Textured grip helps you stay comfortable and focused.',
    price: 3290,
    rating: 4.5,
    reviews: 41,
    image: image('photo-1592432678016-e910b452f9a2'),
    gallery: [
      image('photo-1592432678016-e910b452f9a2', 1200),
      image('photo-1518611012118-696072aa579a', 1200),
    ],
    stock: 0,
    popularity: 57,
    createdAt: '2026-10-14',
    specifications: [
      { label: 'Material', value: 'Textured, easy-clean foam' },
      { label: 'Thickness', value: 'Comfort support' },
      { label: 'Includes', value: 'Carry strap' },
      { label: 'Care', value: 'Wipe clean and air dry' },
    ],
  },
  {
    id: 'ceramic-table-lamp',
    name: 'Soft Light Ceramic Table Lamp',
    category: 'Home & Living',
    categoryLabel: 'Home & living',
    description:
      'A softly sculpted ceramic base and warm shade bring a calm glow to bedside tables, reading nooks and cosy corners.',
    price: 8950,
    rating: 4.7,
    reviews: 38,
    image: image('photo-1507473885765-e6ed057f782c'),
    gallery: [
      image('photo-1507473885765-e6ed057f782c', 1200),
      image('photo-1507473885765-8edc8a9f4e3e', 1200),
    ],
    stock: 11,
    popularity: 64,
    createdAt: '2026-10-11',
    specifications: [
      { label: 'Material', value: 'Ceramic base and fabric shade' },
      { label: 'Light', value: 'Warm ambient lighting' },
      { label: 'Power', value: 'Mains powered' },
      { label: 'Style', value: 'Modern natural' },
    ],
  },
  {
    id: 'leather-crossbody',
    name: 'City Day Crossbody Bag',
    category: 'Fashion',
    categoryLabel: 'Fashion & accessories',
    description:
      'A thoughtfully sized crossbody bag with room for daily essentials, an adjustable strap and a timeless shape for everyday outings.',
    price: 4950,
    previousPrice: 6200,
    rating: 4.6,
    reviews: 58,
    image: image('photo-1548036328-c9fa89d128fa'),
    gallery: [
      image('photo-1548036328-c9fa89d128fa', 1200),
      image('photo-1584917865442-de89df76afd3', 1200),
    ],
    stock: 19,
    popularity: 70,
    createdAt: '2026-10-20',
    specifications: [
      { label: 'Material', value: 'Durable textured finish' },
      { label: 'Closure', value: 'Secure zip closure' },
      { label: 'Strap', value: 'Adjustable crossbody strap' },
      { label: 'Pockets', value: 'Main compartment and inner pocket' },
    ],
  },
  {
    id: 'portable-speaker',
    name: 'Pocket Portable Speaker',
    category: 'Electronics',
    categoryLabel: 'Audio & electronics',
    description:
      'Take your playlists from room to room with this compact wireless speaker. Clear sound and simple controls make it an easy everyday companion.',
    price: 3890,
    rating: 4.4,
    reviews: 76,
    image: image('photo-1608043152269-423dbba4e7e1'),
    gallery: [
      image('photo-1608043152269-423dbba4e7e1', 1200),
      image('photo-1589003077984-894e133dabab', 1200),
    ],
    stock: 27,
    popularity: 79,
    createdAt: '2026-10-16',
    specifications: [
      { label: 'Connection', value: 'Bluetooth wireless' },
      { label: 'Battery', value: 'Rechargeable' },
      { label: 'Design', value: 'Compact portable body' },
      { label: 'Controls', value: 'Simple on-speaker buttons' },
    ],
  },
  {
    id: 'insulated-bottle',
    name: 'On-the-Go Insulated Bottle',
    category: 'Sports',
    categoryLabel: 'Sports & outdoors',
    description:
      'A dependable reusable bottle for your commute, workouts and weekend plans, with a leak-resistant lid and easy-carry shape.',
    price: 1890,
    rating: 4.5,
    reviews: 109,
    image: image('photo-1602143407151-7111542de6e8'),
    gallery: [
      image('photo-1602143407151-7111542de6e8', 1200),
      image('photo-1523362628745-0c100150b504', 1200),
    ],
    stock: 45,
    popularity: 90,
    createdAt: '2026-10-09',
    badge: 'Popular',
    specifications: [
      { label: 'Material', value: 'Reusable stainless steel' },
      { label: 'Lid', value: 'Leak-resistant screw top' },
      { label: 'Care', value: 'Hand wash recommended' },
      { label: 'Use', value: 'Everyday hydration' },
    ],
  },
  {
    id: 'minimal-sunglasses',
    name: 'Weekend Essential Sunglasses',
    category: 'Accessories',
    categoryLabel: 'Accessories',
    description:
      'A lightweight classic frame that adds an effortless finishing touch to sunny-day plans and everyday outfits.',
    price: 2750,
    rating: 4.3,
    reviews: 32,
    image: image('photo-1511499767150-a48a237f0083'),
    gallery: [
      image('photo-1511499767150-a48a237f0083', 1200),
      image('photo-1517841905240-472988babdf9', 1200),
    ],
    stock: 22,
    popularity: 53,
    createdAt: '2026-10-13',
    specifications: [
      { label: 'Frame', value: 'Lightweight acetate style' },
      { label: 'Fit', value: 'Classic everyday fit' },
      { label: 'Includes', value: 'Protective pouch' },
      { label: 'Style', value: 'Timeless neutral' },
    ],
  },
  {
    id: 'wireless-earbuds',
    name: 'True Wireless Everyday Earbuds',
    category: 'Electronics',
    categoryLabel: 'Audio & electronics',
    description:
      'Enjoy easy listening on the move with compact wireless earbuds, a pocket-sized charging case and comfortable in-ear fit.',
    price: 5290,
    previousPrice: 6490,
    rating: 4.6,
    reviews: 97,
    image: image('photo-1606220945770-b5b6c2c55bf1'),
    gallery: [
      image('photo-1606220945770-b5b6c2c55bf1', 1200),
      image('photo-1590658268037-6bf12165a8df', 1200),
    ],
    stock: 13,
    popularity: 91,
    createdAt: '2026-10-29',
    badge: 'New',
    specifications: [
      { label: 'Connection', value: 'Bluetooth wireless' },
      { label: 'Case', value: 'Pocket charging case' },
      { label: 'Fit', value: 'In-ear, multiple tip sizes' },
      { label: 'Controls', value: 'Touch controls' },
    ],
  },
]

export function getProductById(id: string) {
  return products.find((product) => product.id === id)
}

export function getDiscountPercent(product: StoreProduct) {
  return product.previousPrice
    ? Math.round((1 - product.price / product.previousPrice) * 100)
    : 0
}
