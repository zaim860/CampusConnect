const express = require('express');
const { getFoodMenuByStallId, getAllFoodCategories } = require('../controllers/foodMenus.controller');

const router = express.Router();

router.get('/foodCategories', getAllFoodCategories);

router.get('/:stallId', getFoodMenuByStallId);

module.exports = router;
