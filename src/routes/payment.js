const express = require('express');
const router = express.Router();
const {
  createPaymentIntent,
  getConfig,
  handleWebhook
} = require('../controllers/paymentController');

router.post('/create-payment-intent', createPaymentIntent);
router.get('/config', getConfig);

// Stripe webhook - requires raw body
router.post(
  '/webhook',
  express.raw({ type: 'application/json' }),
  handleWebhook
);

module.exports = router;