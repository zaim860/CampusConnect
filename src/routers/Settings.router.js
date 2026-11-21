const express = require('express');
const settingsController = require('../controllers/settings.controller');

const router = express.Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!req.session?.memberId) {
    return res.status(401).json({ error: 'Please log in.' });
  }
  next();
});

router.get('/', settingsController.getSettings);
router.patch('/', settingsController.updateSettings);

module.exports = router;
