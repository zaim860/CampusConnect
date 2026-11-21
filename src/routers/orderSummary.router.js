const express = require('express');
const { getOrderSummary, cancelOrder } = require('../controllers/orderSummary.controller');

const router = express.Router();

router.get('/:orderId', getOrderSummary);
router.put('/:orderId/cancel', cancelOrder);

module.exports = router;