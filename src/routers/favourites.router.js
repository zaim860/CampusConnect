const express = require('express');
const { getFavourites, getFavouriteIds, addFavourite, removeFavourite } = require('../controllers/favourites.controller');

const router = express.Router();

router.get('/', getFavourites);
router.get('/ids', getFavouriteIds);
router.post('/', addFavourite);
router.delete('/:foodId', removeFavourite);

module.exports = router;
