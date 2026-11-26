const express = require('express');
const { getOrderSummary, cancelOrder, completeOrder, requestRefund } = require('../controllers/orderSummary.controller');

const router = express.Router();

router.get('/:orderId', getOrderSummary);
router.put('/:orderId/cancel', cancelOrder);

router.put('/:orderId/complete', completeOrder);
router.post('/:orderId/refund', requestRefund);

module.exports = router;