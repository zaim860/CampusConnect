const pool = require('./db');

module.exports.getAllFoodCourts = async function getAllFoodCourts() {
  const { rows } = await pool.query('SELECT * FROM "food_court"');
  return rows;
};

// Get stalls belonging to a specific food court
module.exports.getStallsByFoodCourt = async function (foodCourtId) {

    const SQL = `
        SELECT
            s.stall_id,
            s.stall_name,
            s.stall_description,
            s.stall_image,
            s.stall_location,
            s.opening_time,
            s.closing_time,
            s.is_active,
            sc.stall_category_name,
            fc.food_court_name,
            COALESCE(ROUND(AVG(sf.rating)::NUMERIC, 1), 0) AS average_rating,
            COUNT(sf.feedback_id)::INT AS total_reviews

        FROM stall s

        JOIN stall_category sc
            ON s.stall_category_id = sc.stall_category_id

        JOIN food_court fc
            ON s.food_court_id = fc.food_court_id

        LEFT JOIN stall_feedback sf
            ON s.stall_id = sf.stall_id

        WHERE s.food_court_id = $1
        AND s.is_active = TRUE

        GROUP BY
            s.stall_id,
            sc.stall_category_name,
            fc.food_court_name

        ORDER BY s.stall_id;
    `;

    const { rows } = await pool.query(SQL, [foodCourtId]);

    return rows;
};

// Get all food categories from database
module.exports.getAllFoodCategories = async function () {

    const SQL = `
        SELECT
            stall_category_id,
            stall_category_name
        FROM stall_category
        ORDER BY stall_category_id;
    `;

    const { rows } = await pool.query(SQL);

    return rows;
};
