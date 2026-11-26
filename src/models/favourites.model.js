const pool = require('./db');

// Get all favourite foods for a member, with stall and food court details
module.exports.getFavouritesByMemberId = async function (memberId) {

    const sql = `
        SELECT
            ff.favourite_id,
            ff.created_at,
            fi.food_id,
            fi.food_name,
            fi.food_short_description,
            fi.food_image,
            fi.price,
            fi.is_available,
            fcat.food_category_name,
            s.stall_id,
            s.stall_name,
            s.stall_location,
            s.is_active AS stall_is_active,
            fc.food_court_id,
            fc.food_court_name
        FROM favourite_food ff
        JOIN food_item fi ON ff.food_id = fi.food_id
        JOIN stall s ON fi.stall_id = s.stall_id
        JOIN food_court fc ON s.food_court_id = fc.food_court_id
        LEFT JOIN food_category fcat ON fi.food_category_id = fcat.food_category_id
        WHERE ff.member_id = $1
        ORDER BY fc.food_court_name, s.stall_name, fi.food_name
    `;

    const result = await pool.query(sql, [memberId]);

    return result.rows;

};

// Get only the food IDs a member has favourited (used to fill the hearts on the food menu)
module.exports.getFavouriteFoodIdsByMemberId = async function (memberId) {

    const sql = `
        SELECT
            food_id
        FROM favourite_food
        WHERE member_id = $1
    `;

    const result = await pool.query(sql, [memberId]);

    return result.rows.map(row => row.food_id);

};

// Check that a food exists
module.exports.findFoodById = async function (foodId) {

    const sql = `
        SELECT
            food_id
        FROM food_item
        WHERE food_id = $1
    `;

    const result = await pool.query(sql, [foodId]);

    return result.rows[0] || null;

};

// Add a food to a member's favourites
// Returns the new row, or null if it was already a favourite
module.exports.insertFavourite = async function (memberId, foodId) {

    const sql = `
        INSERT INTO favourite_food (member_id, food_id)
        VALUES ($1, $2)
        ON CONFLICT (member_id, food_id) DO NOTHING
        RETURNING
            favourite_id,
            food_id
    `;

    const result = await pool.query(sql, [memberId, foodId]);

    return result.rows[0] || null;

};

// Remove a food from a member's favourites
// Returns the number of rows deleted (0 if it was not a favourite)
module.exports.deleteFavourite = async function (memberId, foodId) {

    const sql = `
        DELETE FROM favourite_food
        WHERE member_id = $1
          AND food_id = $2
    `;

    const result = await pool.query(sql, [memberId, foodId]);

    return result.rowCount;

};