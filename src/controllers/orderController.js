const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');

// Create order
exports.createOrder = async (req, res, next) => {
  try {
    const { sessionId, customerInfo, shippingAddress, paymentIntentId } = req.body;

    // Get cart
    const cart = await Cart.findOne({ sessionId }).populate('items.product');
    
    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Cart is empty'
      });
    }

    // Verify stock availability
    for (const item of cart.items) {
      const product = await Product.findById(item.product._id);
      if (!product.inStock || product.stock < item.quantity) {
        return res.status(400).json({
          success: false,
          message: `${product.name} is out of stock`
        });
      }
    }

    // Calculate pricing
    const subtotal = cart.totalAmount;
    const tax = subtotal * 0.1; // 10% tax
    const shipping = subtotal >= 99 ? 0 : 10; // Free shipping over $99
    const total = subtotal + tax + shipping;

    // Create order
    const order = await Order.create({
      sessionId,
      user: req.user?._id,
      customerInfo,
      items: cart.items.map(item => ({
        product: item.product._id,
        name: item.product.name,
        image: item.product.images[0],
        quantity: item.quantity,
        price: item.price
      })),
      shippingAddress,
      paymentInfo: {
        stripePaymentIntentId: paymentIntentId,
        status: 'paid'
      },
      pricing: {
        subtotal,
        tax,
        shipping,
        total
      },
      status: 'processing'
    });

    // Update product stock and sold count
    for (const item of cart.items) {
      await Product.findByIdAndUpdate(item.product._id, {
        $inc: {
          stock: -item.quantity,
          soldCount: item.quantity
        }
      });
    }

    // Clear cart
    await Cart.findOneAndDelete({ sessionId });

    // Populate order before sending
    await order.populate('items.product');

    emailService.sendOrderConfirmation(order, customerInfo)
    .catch(err => console.error('Failed to send order confirmation email:', err));
      
    res.status(201).json({
      success: true,
      data: order
    });
  } catch (error) {
    next(error);
  }
};

// Get single order
exports.getOrder = async (req, res, next) => {
  try {
    const { orderNumber } = req.params;

    const order = await Order.findOne({ orderNumber }).populate('items.product');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.status(200).json({
      success: true,
      data: order
    });
  } catch (error) {
    next(error);
  }
};

// Get user orders
exports.getUserOrders = async (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const query = req.user 
      ? { user: req.user._id }
      : { sessionId: req.headers['x-session-id'] };

    const orders = await Order.find(query)
      .sort('-createdAt')
      .skip(skip)
      .limit(parseInt(limit))
      .populate('items.product');

    const total = await Order.countDocuments(query);

    res.status(200).json({
      success: true,
      data: orders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    next(error);
  }
};

// Admin: Get all orders
exports.getAllOrders = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const query = status ? { status } : {};

    const orders = await Order.find(query)
      .sort('-createdAt')
      .skip(skip)
      .limit(parseInt(limit))
      .populate('items.product user');

    const total = await Order.countDocuments(query);

    res.status(200).json({
      success: true,
      data: orders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    next(error);
  }
};

// Admin: Update order status
exports.updateOrderStatus = async (req, res, next) => {
    try {
      const { orderNumber } = req.params;
      const { status, trackingNumber } = req.body;
  
      const updateData = { status };
      if (trackingNumber) updateData.trackingNumber = trackingNumber;
  
      const order = await Order.findOneAndUpdate(
        { orderNumber },
        updateData,
        { new: true, runValidators: true }
      ).populate('items.product');
  
      if (!order) {
        return res.status(404).json({
          success: false,
          message: 'Order not found'
        });
      }
  
      // Send shipping notification if order is shipped
      if (status === 'shipped' && trackingNumber) {
        const customerInfo = {
          email: order.customerInfo.email,
          firstName: order.customerInfo.firstName
        };
        
        emailService.sendOrderShipped(order, customerInfo, trackingNumber)
          .catch(err => console.error('Failed to send shipping notification:', err));
      }
  
      res.status(200).json({
        success: true,
        data: order
      });
    } catch (error) {
      next(error);
    }
  };
  
// Cancel order
exports.cancelOrder = async (req, res, next) => {
  try {
    const { orderNumber } = req.params;

    const order = await Order.findOne({ orderNumber });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Only allow cancellation if order is pending or processing
    if (!['pending', 'processing'].includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: 'Order cannot be cancelled at this stage'
      });
    }

    order.status = 'cancelled';
    await order.save();

    // Restore product stock
    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: {
          stock: item.quantity,
          soldCount: -item.quantity
        }
      });
    }

    res.status(200).json({
      success: true,
      data: order
    });
  } catch (error) {
    next(error);
  }
};