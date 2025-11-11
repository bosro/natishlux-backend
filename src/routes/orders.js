const express = require('express');
const router = express.Router();
const {
  createOrder,
  getOrder,
  getUserOrders,
  getAllOrders,
  updateOrderStatus,
  cancelOrder
} = require('../controllers/orderController');
const { protect, authorize } = require('../middleware/auth');

// Public/Guest routes
router.post('/', createOrder);
router.get('/:orderNumber', getOrder);
router.get('/', getUserOrders);

// Customer routes
router.delete('/:orderNumber', cancelOrder);

// Admin routes
router.get('/admin/all', protect, authorize('admin'), getAllOrders);
router.put('/admin/:orderNumber', protect, authorize('admin'), updateOrderStatus);

module.exports = router;