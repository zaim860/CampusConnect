const express = require('express');
const { getAllFoodCourts, getStallsByFoodCourt, getAllFoodCategories } = require('../controllers/foodStalls.controller');

const router = express.Router();

router.get('/', getAllFoodCourts);

router.get('/foodCategories', getAllFoodCategories)

// Get stalls belonging to a specific food court
router.get('/:foodCourtId', getStallsByFoodCourt);



module.exports = router;
