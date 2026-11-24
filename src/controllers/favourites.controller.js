const { getFavouritesByMemberId, getFavouriteFoodIdsByMemberId, findFoodById, insertFavourite, deleteFavourite} = require('../models/favourites.model');

// Get all favourite foods for the logged-in member
module.exports.getFavourites = async function (req, res, next) {

    try {

        const memberId = req.session?.memberId;

        if (!memberId) {
            return res.status(401).json({ error: "Please log in first." });
        }

        const rows = await getFavouritesByMemberId(memberId);

        const favourites = rows.map(row => {

            return {
                favouriteId: row.favourite_id,
                foodId: row.food_id,
                foodName: row.food_name,
                foodDescription: row.food_short_description || '',
                foodImage: row.food_image || null,
                foodCategory: row.food_category_name || '',
                price: parseFloat(row.price),
                // A food can only be ordered if it is available AND its stall is open
                isAvailable: row.is_available && row.stall_is_active,
                stallId: row.stall_id,
                stallName: row.stall_name,
                stallLocation: row.stall_location || '',
                foodCourtId: row.food_court_id,
                foodCourtName: row.food_court_name,
                addedAt: row.created_at
            };

        });

        res.status(200).json({
            count: favourites.length,
            favourites: favourites
        });

    } catch (error) {

        next(error);

    }

};

// Get only the favourite food IDs for the logged-in member
module.exports.getFavouriteIds = async function (req, res, next) {

    try {

        const memberId = req.session?.memberId;

        if (!memberId) {
            return res.status(401).json({ error: "Please log in first." });
        }

        const foodIds = await getFavouriteFoodIdsByMemberId(memberId);

        res.status(200).json({ foodIds: foodIds });

    } catch (error) {

        next(error);

    }

};

// Add a food to favourites
module.exports.addFavourite = async function (req, res, next) {

    try {

        const memberId = req.session?.memberId;

        if (!memberId) {
            return res.status(401).json({ error: "Please log in first." });
        }

        const foodId = parseInt(req.body.foodId);

        if (!foodId) {
            return res.status(400).json({ error: "A valid food ID is required." });
        }

        const food = await findFoodById(foodId);

        if (!food) {
            return res.status(404).json({ error: "Food not found." });
        }

        const added = await insertFavourite(memberId, foodId);

        if (!added) {
            return res.status(200).json({ message: "Food is already in your favourites.", foodId: foodId });
        }

        res.status(201).json({ message: "Added to favourites.", foodId: foodId });

    } catch (error) {

        next(error);

    }

};

// Remove a food from favourites
module.exports.removeFavourite = async function (req, res, next) {

    try {

        const memberId = req.session?.memberId;

        if (!memberId) {
            return res.status(401).json({ error: "Please log in first." });
        }

        const foodId = parseInt(req.params.foodId);

        if (!foodId) {
            return res.status(400).json({ error: "A valid food ID is required." });
        }

        const deleted = await deleteFavourite(memberId, foodId);

        if (deleted === 0) {
            return res.status(404).json({ error: "Food is not in your favourites." });
        }

        res.status(200).json({ message: "Removed from favourites.", foodId: foodId });

    } catch (error) {

        next(error);

    }

};