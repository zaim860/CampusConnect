const pool = require('./db');

module.exports.getFoodMenuByStallId = async function (stallId) {

    const sql = `
        SELECT
            s.stall_id,
            s.stall_name,
            s.stall_description,
            fi.food_id,
            fi.food_name,
            fi.food_short_description,
            fi.food_long_description,
            fi.food_image,
            fi.price,
            fi.is_available,
            fc.food_category_name
        FROM stall s
        LEFT JOIN food_item fi ON fi.stall_id = s.stall_id
        LEFT JOIN food_category fc ON fi.food_category_id = fc.food_category_id
        WHERE s.stall_id = $1
          AND s.is_active = TRUE
        ORDER BY fc.food_category_name, fi.food_name
    `;

    const result = await pool.query(sql, [stallId]);

    return result.rows;

};

// Get all food categories
module.exports.getAllFoodCategories = async function () {

    const sql = `
        SELECT
            food_category_id,
            food_category_name
        FROM food_category
        ORDER BY food_category_id
    `;

    const result = await pool.query(sql);

    return result.rows;

};