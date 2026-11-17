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

module.exports = { 
    getOrCreateCart, 
    getCartItems, 
    getSuggestedSnacks, 
    addItemToCart,
    updateItemQuantity, 
    updateItemRemarks, 
    deleteItem 
};