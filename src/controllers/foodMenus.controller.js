const { getFoodMenuByStallId, getAllFoodCategories} = require('../models/foodMenus.model');

// Get food menu by stall ID
module.exports.getFoodMenuByStallId = async function (req, res, next) {

    try {

        const stallId = Number(req.params.stallId);

        // Validate stall ID
        if (!Number.isInteger(stallId) || stallId <= 0) {

            return res.status(400).json({
                message: 'Invalid stall ID'
            });

        }

        const rows = await getFoodMenuByStallId(stallId);

        // No rows means the stall does not exist
        if (rows.length === 0) {

            return res.status(404).json({
                message: 'Stall not found'
            });

        }

        // Stall details are the same on every row
        const stall = {
            stall_id: rows[0].stall_id,
            stall_name: rows[0].stall_name,
            stall_description: rows[0].stall_description
        };

        const foodItems = [];

        rows.forEach(row => {

            // A stall with no food returns one row where food_id is null
            if (row.food_id === null) {
                return;
            }

            foodItems.push({
                food_id: row.food_id,
                food_name: row.food_name,
                food_short_description: row.food_short_description,
                food_long_description: row.food_long_description,
                food_image: row.food_image,
                price: row.price,
                is_available: row.is_available,
                food_category_name: row.food_category_name
            });

        });

        res.status(200).json({ stall, foodItems });

    } catch (error) {

        next(error);

    }

};

// Get all food categories
module.exports.getAllFoodCategories = async function (req, res, next) {

    try {

        const foodCategories = await getAllFoodCategories();

        res.status(200).json(foodCategories);

    } catch (error) {

        next(error);

    }

};