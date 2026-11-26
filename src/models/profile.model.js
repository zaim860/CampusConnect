const db = require('./db');

async function getMemberProfile(memberId) {
    const query = `
        SELECT m.member_id, m.username, m.email, m.profile_picture, w.wallet_balance 
        FROM member m
        LEFT JOIN wallet w ON m.member_id = w.member_id
        WHERE m.member_id = $1
    `;
    const result = await db.query(query, [memberId]);
    return result.rows[0];
}

// Fetches orders ONLY matching the requested statuses
async function getMemberOrdersByStatus(memberId, statuses) {
    const query = `
        SELECT 
            o.order_id, 
            o.status, 
            o.total_amount, 
            o.order_date,
            o.refund_remark,
            o.refund_photo,
            MAX(t.description) AS transaction_desc,
            json_agg(
                json_build_object(
                    'name', f.food_name,
                    'qty', oi.quantity,
                    'price', oi.subtotal,
                    'stall', s.stall_name,
                    'food_court', fc.food_court_name,
                    'remarks', oi.remarks
                )
            ) AS items
        FROM sale_order o
        JOIN sale_order_item oi ON o.order_id = oi.order_id
        JOIN food_item f ON oi.food_id = f.food_id
        JOIN stall s ON f.stall_id = s.stall_id
        JOIN food_court fc ON s.food_court_id = fc.food_court_id
        LEFT JOIN transaction t ON o.order_id = t.order_id AND t.trsc_type = 'PURCHASE'
        WHERE o.member_id = $1 AND o.status = ANY($2::varchar[])
        GROUP BY o.order_id, o.status, o.total_amount, o.order_date, o.refund_remark, o.refund_photo
        ORDER BY o.order_date DESC
    `;
    const result = await db.query(query, [memberId, statuses]);
    return result.rows;
}

async function updateProfilePicture(memberId, imageBase64) {
    const query = `UPDATE member SET profile_picture = $1 WHERE member_id = $2 RETURNING profile_picture`;
    const result = await db.query(query, [imageBase64, memberId]);
    return result.rows[0];
}

module.exports = { getMemberProfile, getMemberOrdersByStatus, updateProfilePicture };