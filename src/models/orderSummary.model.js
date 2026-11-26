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
            soi.remarks,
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

// Cancel an order and refund the member's wallet.
// Everything happens in one database transaction:
// if any step fails, nothing is saved.
module.exports.cancelOrder = async function (orderId, memberId) {

    const client = await pool.connect();

    try {

        await client.query('BEGIN');

        // 1. Get the order and lock it, so it can't be cancelled twice at the same time
        const orderSql = `
            SELECT
                order_id,
                status
            FROM sale_order
            WHERE order_id = $1
              AND member_id = $2
            FOR UPDATE
        `;

        const orderResult = await client.query(orderSql, [orderId, memberId]);

        if (orderResult.rows.length === 0) {
            const error = new Error("Order not found.");
            error.statusCode = 404;
            throw error;
        }

        if (orderResult.rows[0].status !== 'PREPARING') {
            const error = new Error("Only orders that are being prepared can be cancelled.");
            error.statusCode = 400;
            throw error;
        }

        // 2. Find how much was paid for this order, and from which wallet
        const purchaseSql = `
            SELECT
                wallet_id,
                ABS(trsc_amt) AS amount
            FROM transaction
            WHERE order_id = $1
              AND trsc_type = 'PURCHASE'
            ORDER BY date_of_trsc
            LIMIT 1
        `;

        const purchaseResult = await client.query(purchaseSql, [orderId]);

        // 3. Mark the order as cancelled
        const cancelSql = `
            UPDATE sale_order
            SET status = 'CANCELLED'
            WHERE order_id = $1
        `;

        await client.query(cancelSql, [orderId]);

        let refundAmount = 0;

        // 4. If the order was paid for, put the money back and record the refund
        if (purchaseResult.rows.length > 0) {

            const walletId = purchaseResult.rows[0].wallet_id;
            const amount = purchaseResult.rows[0].amount;

            const walletSql = `
                UPDATE wallet
                SET wallet_balance = wallet_balance + $1
                WHERE wallet_id = $2
            `;

            await client.query(walletSql, [amount, walletId]);

            const refundSql = `
                INSERT INTO transaction (wallet_id, order_id, trsc_type, trsc_amt, description)
                VALUES ($1, $2, 'REFUND', $3, $4)
            `;

            await client.query(refundSql, [walletId, orderId, amount, `Refund for cancelled order #${orderId}`]);

            refundAmount = parseFloat(amount);

        }

        await client.query('COMMIT');

        return {
            orderId: orderId,
            status: 'CANCELLED',
            refundAmount: refundAmount
        };

    } catch (error) {

        await client.query('ROLLBACK');
        throw error;

    } finally {

        client.release();

    }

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