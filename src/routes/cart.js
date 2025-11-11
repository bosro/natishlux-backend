const express = require('express');
const router = express.Router();
const {
  getCart,
  addToCart,
  updateCartItem,
  updateShippingMethod,
  removeFromCart,
  clearCart
} = require('../controllers/cartController');

router.get('/', getCart);
router.post('/add', addToCart);
router.put('/update', updateCartItem);
router.put('/shipping', updateShippingMethod); // New route
router.delete('/remove/:productId', removeFromCart);
router.delete('/clear', clearCart);

module.exports = router;