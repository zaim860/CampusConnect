const db = require('./db');

async function getOrCreateCart(memberId) {
    let result = await db.query(`SELECT cart_id FROM cart WHERE member_id = $1`, [memberId]);
    if (result.rows.length === 0) {
        result = await db.query(`INSERT INTO cart (member_id) VALUES ($1) RETURNING cart_id`, [memberId]);
    }
    return result.rows[0];
}

async function getCartItems(cartId) {
    const query = `
        SELECT 
            ci.cart_item_id, ci.food_id, ci.quantity, ci.remarks,
            f.food_name, f.food_short_description, f.food_image, f.price,
            s.stall_name, fc.food_court_name
        FROM cart_item ci
        JOIN food_item f ON ci.food_id = f.food_id
        JOIN stall s ON f.stall_id = s.stall_id
        JOIN food_court fc ON s.food_court_id = fc.food_court_id
        WHERE ci.cart_id = $1
        ORDER BY ci.cart_item_id ASC
    `;
    const result = await db.query(query, [cartId]);
    return result.rows;
}

async function getSuggestedSnacks() {
    const query = `
        SELECT f.food_id, f.food_name, f.price, f.food_image, s.stall_name 
        FROM food_item f
        JOIN stall s ON f.stall_id = s.stall_id
        JOIN food_category fc ON f.food_category_id = fc.food_category_id
        WHERE (fc.food_category_name ILIKE '%snack%' 
           OR fc.food_category_name ILIKE '%drink%' 
           OR fc.food_category_name ILIKE '%beverage%')
        AND f.is_available = TRUE
        ORDER BY RANDOM() LIMIT 3
    `;
    const result = await db.query(query);
    return result.rows;
}

async function updateItemQuantity(cartItemId, cartId, quantity) {
    const result = await db.query(`UPDATE cart_item SET quantity = $1 WHERE cart_item_id = $2 AND cart_id = $3 RETURNING cart_item_id`, [quantity, cartItemId, cartId]);
    return result.rowCount;
}

async function updateItemRemarks(cartItemId, cartId, remarks) {
    const result = await db.query(`UPDATE cart_item SET remarks = $1 WHERE cart_item_id = $2 AND cart_id = $3 RETURNING cart_item_id`, [remarks, cartItemId, cartId]);
    return result.rowCount;
}

async function deleteItem(cartItemId, cartId) {
    const result = await db.query(`DELETE FROM cart_item WHERE cart_item_id = $1 AND cart_id = $2`, [cartItemId, cartId]);
    return result.rowCount;
}

async function addItemToCart(cartId, foodId, quantity = 1) {
    // 1. Check if this food is already in the cart
    const checkQuery = `SELECT cart_item_id, quantity FROM cart_item WHERE cart_id = $1 AND food_id = $2`;
    const checkResult = await db.query(checkQuery, [cartId, foodId]);

    if (checkResult.rows.length > 0) {
        // 2. If it exists, just update the quantity
        const existingId = checkResult.rows[0].cart_item_id;
        const newQty = checkResult.rows[0].quantity + quantity;
        await db.query(`UPDATE cart_item SET quantity = $1 WHERE cart_item_id = $2`, [newQty, existingId]);
        return existingId;
    } else {
        // 3. If it doesn't exist, insert a new row
        const insertQuery = `INSERT INTO cart_item (cart_id, food_id, quantity, remarks) VALUES ($1, $2, $3, '') RETURNING cart_item_id`;
        const insertResult = await db.query(insertQuery, [cartId, foodId, quantity]);
        return insertResult.rows[0].cart_item_id;
    }
}

async function processCheckout(memberId, cartItemIds, voucherCode, pickupTime) {
    const client = await db.connect();
    try {
        await client.query('BEGIN');

        // 1. Fetch selected cart items belonging to this member
        const itemsRes = await client.query(`
            SELECT ci.cart_item_id, ci.food_id, ci.quantity, ci.remarks, f.price
            FROM cart_item ci
            JOIN cart c ON ci.cart_id = c.cart_id
            JOIN food_item f ON ci.food_id = f.food_id
            WHERE c.member_id = $1 AND ci.cart_item_id = ANY($2::int[])
        `, [memberId, cartItemIds]);

        if (itemsRes.rows.length === 0) {
            const err = new Error("Selected cart items not found.");
            err.statusCode = 400;
            throw err;
        }

        // 2. Calculate subtotal & apply 20% FAS discount on the server
        let subtotal = 0;
        for (const item of itemsRes.rows) {
            subtotal += parseFloat(item.price) * item.quantity;
        }
        const discount = voucherCode === 'FAS20' ? subtotal * 0.20 : 0;
        const finalTotal = Number((subtotal - discount).toFixed(2));

        // 3. Check & deduct wallet balance
        const walletRes = await client.query(
            `SELECT wallet_id, wallet_balance FROM wallet WHERE member_id = $1 FOR UPDATE`,
            [memberId]
        );
        if (walletRes.rows.length === 0 || parseFloat(walletRes.rows[0].wallet_balance) < finalTotal) {
            const err = new Error("Insufficient wallet balance.");
            err.statusCode = 400;
            throw err;
        }

        const walletId = walletRes.rows[0].wallet_id;
        await client.query(
            `UPDATE wallet SET wallet_balance = wallet_balance - $1 WHERE wallet_id = $2`,
            [finalTotal, walletId]
        );

        // 4. Create sale_order
        const orderRes = await client.query(
            `INSERT INTO sale_order (member_id, total_amount, status) VALUES ($1, $2, 'PREPARING') RETURNING order_id`,
            [memberId, finalTotal]
        );
        const orderId = orderRes.rows[0].order_id;

        // 5. Insert sale_order_items
        for (const item of itemsRes.rows) {
            const unitPrice = parseFloat(item.price);
            const itemSubtotal = Number((unitPrice * item.quantity).toFixed(2));
            await client.query(
                `INSERT INTO sale_order_item (order_id, food_id, quantity, unit_price, subtotal, remarks)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [orderId, item.food_id, item.quantity, unitPrice, itemSubtotal, item.remarks || null]
            );
        }

        // 6. Record wallet transaction
        const desc = `Order #${orderId} (Pickup: ${pickupTime || 'ASAP'}${voucherCode === 'FAS20' ? ', FAS 20% Off' : ''})`;
        await client.query(
            `INSERT INTO transaction (wallet_id, order_id, trsc_type, trsc_amt, description) VALUES ($1, $2, 'PURCHASE', $3, $4)`,
            [walletId, orderId, finalTotal, desc]
        );

        // 7. Remove checked-out items from cart
        await client.query(
            `DELETE FROM cart_item WHERE cart_item_id = ANY($1::int[])`,
            [cartItemIds]
        );

        await client.query('COMMIT');
        return { orderId, finalTotal };
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

module.exports = { 
    getOrCreateCart, 
    getCartItems, 
    getSuggestedSnacks, 
    addItemToCart,
    updateItemQuantity, 
    updateItemRemarks, 
    deleteItem,
    processCheckout
};