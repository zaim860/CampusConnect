const express = require('express');
const router = express.Router();
const profileController = require('../controllers/profile.controller');

router.get('/data', profileController.getProfileData);
router.post('/upload', profileController.uploadProfilePic);

router.get('/orders', profileController.getProfileOrders);

module.exports = router;