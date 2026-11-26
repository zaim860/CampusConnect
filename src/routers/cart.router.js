const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cart.controller');

router.get('/data', cartController.getCartSummary);
router.post('/add', cartController.addToCart);
router.put('/update', cartController.updateCartItem);
router.put('/remarks', cartController.updateCartRemarks);
router.delete('/delete', cartController.deleteCartItem);

router.post('/checkout', cartController.checkoutCart);

module.exports = router;