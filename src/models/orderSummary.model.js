const pool = require('./db');

// Get order by order ID (only if it belongs to this member)
module.exports.getOrderById = async function (orderId, memberId) {
    const sql = `
        SELECT
            order_id,
            member_id,
            order_date,
            total_amount,
            status,
            refund_remark,
            refund_photo
        FROM sale_order
        WHERE order_id = $1
          AND member_id = $2
    `;
    const result = await pool.query(sql, [orderId, memberId]);
    return result.rows[0] || null;
};

// Get all items in an order, with food, stall and food court details
module.exports.getOrderItems = async function (orderId) {

    const sql = `
        SELECT
            soi.order_item_id,
            soi.food_id,
            soi.quantity,
            soi.unit_price,
            soi.subtotal,
            fi.food_name,
            fi.food_image,
            s.stall_name,
            s.stall_location,
            fc.food_court_name
        FROM sale_order_item soi
        JOIN food_item fi ON soi.food_id = fi.food_id
        JOIN stall s ON fi.stall_id = s.stall_id
        JOIN food_court fc ON s.food_court_id = fc.food_court_id
        WHERE soi.order_id = $1
        ORDER BY soi.order_item_id
    `;

    const result = await pool.query(sql, [orderId]);

    return result.rows;

};

// Get wallet transactions linked to an order (purchase / refund)
module.exports.getOrderTransactions = async function (orderId) {

    const sql = `
        SELECT
            trsc_id,
            trsc_type,
            trsc_amt,
            description,
            date_of_trsc
        FROM transaction
        WHERE order_id = $1
        ORDER BY date_of_trsc
    `;

    const result = await pool.query(sql, [orderId]);

    return result.rows;

};

// Cancel order (only if it is still preparing)
// Returns the updated order, or null if nothing was changed
module.exports.cancelOrder = async function (orderId, memberId) {

    const sql = `
        UPDATE sale_order
        SET status = 'CANCELLED'
        WHERE order_id = $1
          AND member_id = $2
          AND status = 'PREPARING'
        RETURNING
            order_id,
            status
    `;

    const result = await pool.query(sql, [orderId, memberId]);

    return result.rows[0] || null;

};

// Confirm collection (PREPARING -> COMPLETED)
module.exports.completeOrder = async function (orderId, memberId) {
    const sql = `
        UPDATE sale_order
        SET status = 'COMPLETED'
        WHERE order_id = $1
          AND member_id = $2
          AND status = 'PREPARING'
        RETURNING order_id, status
    `;
    const result = await pool.query(sql, [orderId, memberId]);
    return result.rows[0] || null;
};

// Request refund (COMPLETED -> REFUND)
module.exports.requestRefund = async function (orderId, memberId, remark, photoBase64) {
    const sql = `
        UPDATE sale_order
        SET status = 'REFUND',
            refund_remark = $3,
            refund_photo = $4
        WHERE order_id = $1
          AND member_id = $2
          AND status = 'COMPLETED'
        RETURNING order_id, status, refund_remark, refund_photo
    `;
    const result = await pool.query(sql, [orderId, memberId, remark, photoBase64]);
    return result.rows[0] || null;
};