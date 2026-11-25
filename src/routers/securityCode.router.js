const express = require('express');
const securityCodeController = require('../controllers/securityCode.controller');

const router = express.Router();

router.post(
  '/access',
  securityCodeController.requirePasscode(),
  securityCodeController.getBudgetAccess,
);

module.exports = router;
