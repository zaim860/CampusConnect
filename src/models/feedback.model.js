const pool = require('./db');

module.exports.hasMemberOrderedFromStall = async function (memberId, stallId) {
    const sql = `
        SELECT 1
        FROM sale_order so
        JOIN sale_order_item soi ON so.order_id = soi.order_id
        JOIN food_item fi ON soi.food_id = fi.food_id
        WHERE so.member_id = $1
          AND fi.stall_id = $2
          AND so.status NOT IN ('CANCELLED', 'REFUND')
        LIMIT 1
    `;
    const result = await pool.query(sql, [memberId, stallId]);
    return result.rows.length > 0;
};

module.exports.getFeedbackByStallId = async function (stallId) {
    const sql = `
        SELECT
            sf.feedback_id,
            sf.stall_id,
            sf.member_id,
            m.username,
            sf.rating,
            sf.comment,
            sf.created_at,
            sf.updated_at
        FROM stall_feedback sf
        JOIN member m ON sf.member_id = m.member_id
        WHERE sf.stall_id = $1
        ORDER BY sf.created_at DESC
    `;
    const result = await pool.query(sql, [stallId]);
    return result.rows;
};

module.exports.getFeedbackByMemberId = async function (memberId) {
    const sql = `
        SELECT
            sf.feedback_id,
            sf.stall_id,
            s.stall_name,
            sf.rating,
            sf.comment,
            sf.created_at,
            sf.updated_at
        FROM stall_feedback sf
        JOIN stall s ON sf.stall_id = s.stall_id
        WHERE sf.member_id = $1
        ORDER BY sf.created_at DESC
    `;
    const result = await pool.query(sql, [memberId]);
    return result.rows;
};

module.exports.getStallRatingSummary = async function (stallId) {
    const sql = `
        SELECT
            COUNT(*)::INT AS total_reviews,
            COALESCE(ROUND(AVG(rating)::NUMERIC, 1), 0) AS average_rating
        FROM stall_feedback
        WHERE stall_id = $1
    `;
    const result = await pool.query(sql, [stallId]);
    return result.rows[0];
};

module.exports.createFeedback = async function ({ stallId, memberId, rating, comment }) {
    const sql = `
        INSERT INTO stall_feedback (stall_id, member_id, rating, comment)
        VALUES ($1, $2, $3, $4)
        RETURNING feedback_id, stall_id, member_id, rating, comment, created_at, updated_at
    `;
    const result = await pool.query(sql, [stallId, memberId, rating, comment]);
    return result.rows[0];
};

module.exports.updateFeedback = async function ({ feedbackId, memberId, rating, comment }) {
    const sql = `
        UPDATE stall_feedback
        SET rating = $1,
            comment = $2,
            updated_at = CURRENT_TIMESTAMP
        WHERE feedback_id = $3
          AND member_id = $4
        RETURNING feedback_id, stall_id, member_id, rating, comment, created_at, updated_at
    `;
    const result = await pool.query(sql, [rating, comment, feedbackId, memberId]);
    return result.rows[0] || null;
};

module.exports.deleteFeedback = async function ({ feedbackId, memberId }) {
    const sql = `
        DELETE FROM stall_feedback
        WHERE feedback_id = $1
          AND member_id = $2
        RETURNING feedback_id
    `;
    const result = await pool.query(sql, [feedbackId, memberId]);
    return result.rows[0] || null;
};