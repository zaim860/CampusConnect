const express = require('express');
const router = express.Router();
const feedbackController = require('../controllers/feedback.controller');

router.get('/my', feedbackController.getMyFeedback);
router.get('/stall/:stallId', feedbackController.getStallFeedback);
router.post('/stall/:stallId', feedbackController.addStallFeedback);
router.put('/:feedbackId', feedbackController.editStallFeedback);
router.delete('/:feedbackId', feedbackController.removeStallFeedback);

module.exports = router;