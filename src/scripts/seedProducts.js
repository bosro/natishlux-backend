const mongoose = require('mongoose');
const Product = require('../models/Product');
require('dotenv').config();

const products = [
  {
    name: '12" Virgin Wavy',
    description: 'Premium virgin hair with natural wavy texture. Perfect for everyday wear.',
    price: 200.00,
    category: 'virgin-hair',
    images: ['assets/img/rn.jpg'],
    stock: 50,
    inStock: true,
    featured: true,
    specifications: {
      length: '12 inches',
      texture: 'Wavy',
      color: 'Natural Black',
      material: '100% Virgin Human Hair'
    }
  },
  {
    name: '14 inches 1B/Ginger Wavy Hair',
    description: 'Beautiful two-tone wavy hair with natural black and ginger highlights.',
    price: 250.00,
    category: 'wigs',
    images: ['assets/img/newone.jpg'],
    stock: 30,
    inStock: true,
    featured: true,
    specifications: {
      length: '14 inches',
      texture: 'Wavy',
      color: '1B/Ginger',
      material: '100% Human Hair'
    }
  },
  {
    name: '16 inches Virgin Wavy',
    description: 'Luxurious virgin wavy hair for a glamorous look.',
    price: 300.00,
    category: 'wigs',
    images: ['assets/img/www.jpg'],
    stock: 25,
    inStock: true,
    featured: true,
    specifications: {
      length: '16 inches',
      texture: 'Wavy',
      color: 'Natural Black',
      material: '100% Virgin Human Hair'
    }
  },
  {
    name: '20" Raw Curly Hair',
    description: 'Natural curly texture with amazing bounce and volume.',
    price: 70.00,
    category: 'bundles',
    images: ['assets/img/s1.jpg'],
    stock: 60,
    inStock: true,
    featured: false,
    specifications: {
      length: '20 inches',
      texture: 'Curly',
      color: 'Natural',
      material: 'Raw Human Hair'
    }
  },
  {
    name: '18" Straight Hair',
    description: 'Sleek straight hair for a polished, professional look.',
    price: 180.00,
    category: 'bundles',
    images: ['assets/img/s2.jpg'],
    stock: 45,
    inStock: true,
    featured: false,
    specifications: {
      length: '18 inches',
      texture: 'Straight',
      color: 'Natural Black',
      material: '100% Human Hair'
    }
  },
  {
    name: '22" Body Wave',
    description: 'Elegant body wave pattern for effortless beauty.',
    price: 320.00,
    category: 'bundles',
    images: ['assets/img/s3.jpg'],
    stock: 35,
    inStock: true,
    featured: true,
    specifications: {
      length: '22 inches',
      texture: 'Body Wave',
      color: 'Natural',
      material: '100% Virgin Hair'
    }
  },
  {
    name: '24" Deep Wave',
    description: 'Stunning deep wave texture for maximum impact.',
    price: 350.00,
    category: 'wigs',
    images: ['assets/img/s4.jpg'],
    stock: 20,
    inStock: true,
    featured: true,
    specifications: {
      length: '24 inches',
      texture: 'Deep Wave',
      color: 'Natural Black',
      material: '100% Virgin Hair'
    }
  },
  {
    name: '20" Water Wave',
    description: 'Beautiful water wave pattern with natural movement.',
    price: 280.00,
    category: 'wigs',
    images: ['assets/img/s5.jpg'],
    stock: 40,
    inStock: true,
    featured: false,
    specifications: {
      length: '20 inches',
      texture: 'Water Wave',
      color: 'Natural',
      material: '100% Human Hair'
    }
  }
];

const seedProducts = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ MongoDB connected');

    // Clear existing products
    await Product.deleteMany();
    console.log('🗑️  Cleared existing products');

    // Insert new products
    await Product.insertMany(products);
    console.log('✅ Products seeded successfully');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding products:', error);
    process.exit(1);
  }
};

seedProducts();