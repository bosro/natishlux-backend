const Cart = require('../models/Cart');
const Product = require('../models/Product');

// Shipping rates
const SHIPPING_RATES = {
  standard: { cost: 10, name: 'Standard Shipping', days: '5-7 business days' },
  express: { cost: 25, name: 'Express Shipping', days: '2-3 business days' },
  pickup: { cost: 0, name: 'Store Pickup', days: 'Same day' }
};

const FREE_SHIPPING_THRESHOLD = 99;

// Calculate shipping cost
const calculateShipping = (subtotal, method = 'standard') => {
  if (subtotal >= FREE_SHIPPING_THRESHOLD) {
    return 0; // Free shipping
  }
  return SHIPPING_RATES[method]?.cost || SHIPPING_RATES.standard.cost;
};

// @desc    Get cart
// @route   GET /api/cart
// @access  Public
exports.getCart = async (req, res, next) => {
  try {
    const sessionId = req.headers['x-session-id'];

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: 'Session ID required'
      });
    }

    let cart = await Cart.findOne({ sessionId }).populate('items.product');

    if (!cart) {
      cart = await Cart.create({
        sessionId,
        items: [],
        totalAmount: 0,
        shippingMethod: 'standard',
        shippingCost: 0
      });
    }

    // Calculate shipping
    const subtotal = cart.totalAmount;
    const shippingCost = calculateShipping(subtotal, cart.shippingMethod);
    cart.shippingCost = shippingCost;

    res.status(200).json({
      success: true,
      data: {
        items: cart.items,
        totalAmount: cart.totalAmount,
        shippingMethod: cart.shippingMethod,
        shippingCost: shippingCost,
        shippingOptions: SHIPPING_RATES,
        freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
        qualifiesForFreeShipping: subtotal >= FREE_SHIPPING_THRESHOLD
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add item to cart
// @route   POST /api/cart/add
// @access  Public
exports.addToCart = async (req, res, next) => {
  try {
    const { productId, quantity = 1 } = req.body;
    let sessionId = req.headers['x-session-id'];

    if (!sessionId) {
      const { v4: uuidv4 } = require('uuid');
      sessionId = uuidv4();
    }

    // Validate product
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    if (!product.inStock || product.stock < quantity) {
      return res.status(400).json({
        success: false,
        message: 'Product is out of stock'
      });
    }

    // Find or create cart
    let cart = await Cart.findOne({ sessionId });
    
    if (!cart) {
      cart = new Cart({
        sessionId,
        items: [],
        totalAmount: 0
      });
    }

    // Check if product already in cart
    const existingItemIndex = cart.items.findIndex(
      item => item.product.toString() === productId
    );

    if (existingItemIndex > -1) {
      // Update quantity
      cart.items[existingItemIndex].quantity += quantity;
      
      // Check stock
      if (cart.items[existingItemIndex].quantity > product.stock) {
        return res.status(400).json({
          success: false,
          message: `Only ${product.stock} items available in stock`
        });
      }
    } else {
      // Add new item
      cart.items.push({
        product: productId,
        quantity,
        price: product.price
      });
    }

    await cart.save();
    await cart.populate('items.product');

    // Calculate shipping
    const subtotal = cart.totalAmount;
    const shippingCost = calculateShipping(subtotal, cart.shippingMethod);
    cart.shippingCost = shippingCost;

    res.status(200).json({
      success: true,
      sessionId,
      data: {
        items: cart.items,
        totalAmount: cart.totalAmount,
        shippingMethod: cart.shippingMethod,
        shippingCost: shippingCost,
        shippingOptions: SHIPPING_RATES,
        freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
        qualifiesForFreeShipping: subtotal >= FREE_SHIPPING_THRESHOLD
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update cart item quantity
// @route   PUT /api/cart/update
// @access  Public
exports.updateCartItem = async (req, res, next) => {
  try {
    const { productId, quantity } = req.body;
    const sessionId = req.headers['x-session-id'];

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: 'Session ID required'
      });
    }

    const cart = await Cart.findOne({ sessionId });
    
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found'
      });
    }

    const itemIndex = cart.items.findIndex(
      item => item.product.toString() === productId
    );

    if (itemIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Item not found in cart'
      });
    }

    // Validate stock
    const product = await Product.findById(productId);
    if (quantity > product.stock) {
      return res.status(400).json({
        success: false,
        message: `Only ${product.stock} items available`
      });
    }

    cart.items[itemIndex].quantity = quantity;
    await cart.save();
    await cart.populate('items.product');

    // Calculate shipping
    const subtotal = cart.totalAmount;
    const shippingCost = calculateShipping(subtotal, cart.shippingMethod);
    cart.shippingCost = shippingCost;

    res.status(200).json({
      success: true,
      data: {
        items: cart.items,
        totalAmount: cart.totalAmount,
        shippingMethod: cart.shippingMethod,
        shippingCost: shippingCost,
        shippingOptions: SHIPPING_RATES,
        freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
        qualifiesForFreeShipping: subtotal >= FREE_SHIPPING_THRESHOLD
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update shipping method
// @route   PUT /api/cart/shipping
// @access  Public
exports.updateShippingMethod = async (req, res, next) => {
  try {
    const { shippingMethod } = req.body;
    const sessionId = req.headers['x-session-id'];

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: 'Session ID required'
      });
    }

    if (!SHIPPING_RATES[shippingMethod]) {
      return res.status(400).json({
        success: false,
        message: 'Invalid shipping method'
      });
    }

    const cart = await Cart.findOne({ sessionId }).populate('items.product');
    
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found'
      });
    }

    cart.shippingMethod = shippingMethod;
    await cart.save();

    // Calculate shipping
    const subtotal = cart.totalAmount;
    const shippingCost = calculateShipping(subtotal, shippingMethod);
    cart.shippingCost = shippingCost;

    res.status(200).json({
      success: true,
      data: {
        items: cart.items,
        totalAmount: cart.totalAmount,
        shippingMethod: cart.shippingMethod,
        shippingCost: shippingCost,
        shippingOptions: SHIPPING_RATES,
        freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
        qualifiesForFreeShipping: subtotal >= FREE_SHIPPING_THRESHOLD
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Remove item from cart
// @route   DELETE /api/cart/remove/:productId
// @access  Public
exports.removeFromCart = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const sessionId = req.headers['x-session-id'];

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: 'Session ID required'
      });
    }

    const cart = await Cart.findOne({ sessionId });
    
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found'
      });
    }

    cart.items = cart.items.filter(
      item => item.product.toString() !== productId
    );

    await cart.save();
    await cart.populate('items.product');

    // Calculate shipping
    const subtotal = cart.totalAmount;
    const shippingCost = calculateShipping(subtotal, cart.shippingMethod);
    cart.shippingCost = shippingCost;

    res.status(200).json({
      success: true,
      data: {
        items: cart.items,
        totalAmount: cart.totalAmount,
        shippingMethod: cart.shippingMethod,
        shippingCost: shippingCost,
        shippingOptions: SHIPPING_RATES,
        freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
        qualifiesForFreeShipping: subtotal >= FREE_SHIPPING_THRESHOLD
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Clear cart
// @route   DELETE /api/cart/clear
// @access  Public
exports.clearCart = async (req, res, next) => {
  try {
    const sessionId = req.headers['x-session-id'];

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: 'Session ID required'
      });
    }

    await Cart.findOneAndDelete({ sessionId });

    res.status(200).json({
      success: true,
      data: {
        items: [],
        totalAmount: 0,
        shippingMethod: 'standard',
        shippingCost: 0
      }
    });
  } catch (error) {
    next(error);
  }
};