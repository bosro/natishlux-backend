const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const Product = require('../models/Product');
const Order = require('../models/Order');

// Only load S3 service if available
let uploadMultiple, isS3Configured;
try {
  const s3Service = require('../services/s3Service');
  uploadMultiple = s3Service.uploadMultiple;
  isS3Configured = s3Service.isS3Configured;
} catch (e) {
  console.log('⚠ S3 service not available');
}

// Create product with images
router.post('/products', protect, authorize('admin'), (req, res, next) => {
  // Check if upload middleware is available
  if (!uploadMultiple) {
    return res.status(503).json({
      success: false,
      message: 'Image upload service not configured'
    });
  }

  // Handle file upload
  uploadMultiple(req, res, async (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: err.message
      });
    }

    try {
      const {
        name,
        description,
        price,
        category,
        stock,
        specifications,
        featured
      } = req.body;

      // Validate required fields
      if (!name || !description || !price || !category) {
        return res.status(400).json({
          success: false,
          message: 'Please provide all required fields'
        });
      }

      // Get image URLs from uploaded files
      let images = [];
      if (req.files && req.files.length > 0) {
        images = req.files.map(file => {
          return isS3Configured 
            ? file.location 
            : `${process.env.BACKEND_URL || 'http://localhost:5000'}/uploads/products/${file.filename}`;
        });
      } else {
        // If no images uploaded, require at least a URL
        if (!req.body.images || req.body.images.length === 0) {
          return res.status(400).json({
            success: false,
            message: 'At least one product image is required'
          });
        }
        images = JSON.parse(req.body.images);
      }

      // Parse specifications if it's a string
      let parsedSpecs = specifications;
      if (typeof specifications === 'string') {
        try {
          parsedSpecs = JSON.parse(specifications);
        } catch (e) {
          parsedSpecs = {};
        }
      }

      // Create product
      const product = await Product.create({
        name,
        description,
        price: parseFloat(price),
        category,
        images,
        stock: parseInt(stock) || 0,
        specifications: parsedSpecs || {},
        featured: featured === 'true' || featured === true
      });

      res.status(201).json({
        success: true,
        data: product
      });
    } catch (error) {
      next(error);
    }
  });
});

// Update product
router.put('/products/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Update fields
    const {
      name,
      description,
      price,
      category,
      stock,
      specifications,
      featured,
      images
    } = req.body;

    if (name) product.name = name;
    if (description) product.description = description;
    if (price) product.price = parseFloat(price);
    if (category) product.category = category;
    if (stock !== undefined) product.stock = parseInt(stock);
    if (featured !== undefined) product.featured = featured;
    if (specifications) product.specifications = specifications;
    if (images) product.images = images;

    await product.save();

    res.status(200).json({
      success: true,
      data: product
    });
  } catch (error) {
    next(error);
  }
});

// Delete product
router.delete('/products/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    await product.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    next(error);
  }
});

// Get all orders (admin)
router.get('/orders', protect, authorize('admin'), async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;

    const query = {};
    if (status) query.status = status;

    const orders = await Order.find(query)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate('items.product');

    const count = await Order.countDocuments(query);

    res.status(200).json({
      success: true,
      data: orders,
      pagination: {
        page: parseInt(page),
        pages: Math.ceil(count / limit),
        total: count
      }
    });
  } catch (error) {
    next(error);
  }
});

// Update order status
router.patch('/orders/:orderNumber/status', protect, authorize('admin'), async (req, res, next) => {
  try {
    const { orderNumber } = req.params;
    const { status, trackingNumber } = req.body;

    const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status'
      });
    }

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
      try {
        const emailService = require('../services/emailService');
        const customerInfo = {
          email: order.customerInfo.email,
          firstName: order.customerInfo.firstName
        };
        
        emailService.sendOrderShipped(order, customerInfo, trackingNumber)
          .catch(err => console.error('Failed to send shipping notification:', err));
      } catch (e) {
        console.log('Email service not available');
      }
    }

    res.status(200).json({
      success: true,
      data: order
    });
  } catch (error) {
    next(error);
  }
});

// Dashboard stats
router.get('/stats', protect, authorize('admin'), async (req, res, next) => {
  try {
    const totalProducts = await Product.countDocuments();
    const totalOrders = await Order.countDocuments();
    const pendingOrders = await Order.countDocuments({ status: 'pending' });
    
    const totalRevenue = await Order.aggregate([
      { $match: { status: { $in: ['processing', 'shipped', 'delivered'] } } },
      { $group: { _id: null, total: { $sum: '$pricing.total' } } }
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalProducts,
        totalOrders,
        pendingOrders,
        totalRevenue: totalRevenue[0]?.total || 0
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;