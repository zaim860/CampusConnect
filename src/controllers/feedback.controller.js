const FeedbackModel = require('../models/feedback.model');

// GET /api/feedback/my
async function getMyFeedback(req, res, next) {
    try {
        const memberId = Number(req.session.memberId);
        const reviews = await FeedbackModel.getFeedbackByMemberId(memberId);
        res.status(200).json(reviews);
    } catch (error) {
        next(error);
    }
}

// GET /api/feedback/stall/:stallId
async function getStallFeedback(req, res, next) {
    try {
        const stallId = Number(req.params.stallId);
        const currentMemberId = Number(req.session.memberId);

        if (!Number.isInteger(stallId) || stallId <= 0) {
            return res.status(400).json({ error: 'Invalid stall ID' });
        }

        const [summary, rows, canReview] = await Promise.all([
            FeedbackModel.getStallRatingSummary(stallId),
            FeedbackModel.getFeedbackByStallId(stallId),
            FeedbackModel.hasMemberOrderedFromStall(currentMemberId, stallId),
        ]);

        const reviews = rows.map(row => ({
            ...row,
            is_owner: row.member_id === currentMemberId,
        }));

        res.status(200).json({
            averageRating: Number(summary.average_rating),
            totalReviews: summary.total_reviews,
            canReview,
            reviews,
        });
    } catch (error) {
        next(error);
    }
}

// POST /api/feedback/stall/:stallId
async function addStallFeedback(req, res, next) {
    try {
        const stallId = Number(req.params.stallId);
        const memberId = Number(req.session.memberId);
        const rating = Number(req.body.rating);
        const comment = (req.body.comment || '').trim();

        if (!Number.isInteger(stallId) || stallId <= 0) {
            return res.status(400).json({ error: 'Invalid stall ID' });
        }

        const hasOrdered = await FeedbackModel.hasMemberOrderedFromStall(memberId, stallId);
        if (!hasOrdered) {
            return res.status(403).json({
                error: 'You can only leave feedback after ordering from this stall.',
            });
        }

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
        }
        if (!comment || comment.length > 500) {
            return res.status(400).json({ error: 'Comment is required and must be under 500 characters.' });
        }

        const feedback = await FeedbackModel.createFeedback({ stallId, memberId, rating, comment });
        res.status(201).json(feedback);
    } catch (error) {
        next(error);
    }
}

// PUT /api/feedback/:feedbackId
async function editStallFeedback(req, res, next) {
    try {
        const feedbackId = Number(req.params.feedbackId);
        const memberId = Number(req.session.memberId);
        const rating = Number(req.body.rating);
        const comment = (req.body.comment || '').trim();

        if (!Number.isInteger(feedbackId) || feedbackId <= 0) {
            return res.status(400).json({ error: 'Invalid feedback ID' });
        }
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
        }
        if (!comment || comment.length > 500) {
            return res.status(400).json({ error: 'Comment is required and must be under 500 characters.' });
        }

        const updated = await FeedbackModel.updateFeedback({ feedbackId, memberId, rating, comment });
        if (!updated) {
            return res.status(404).json({ error: 'Review not found or you do not have permission to edit it.' });
        }

        res.status(200).json(updated);
    } catch (error) {
        next(error);
    }
}

// DELETE /api/feedback/:feedbackId
async function removeStallFeedback(req, res, next) {
    try {
        const feedbackId = Number(req.params.feedbackId);
        const memberId = Number(req.session.memberId);

        if (!Number.isInteger(feedbackId) || feedbackId <= 0) {
            return res.status(400).json({ error: 'Invalid feedback ID' });
        }

        const deleted = await FeedbackModel.deleteFeedback({ feedbackId, memberId });
        if (!deleted) {
            return res.status(404).json({ error: 'Review not found or you do not have permission to delete it.' });
        }

        res.status(200).json({ message: 'Review deleted successfully.' });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    getMyFeedback,
    getStallFeedback,
    addStallFeedback,
    editStallFeedback,
    removeStallFeedback,
};