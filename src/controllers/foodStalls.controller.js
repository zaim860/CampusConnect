const { getAllFoodCourts, getStallsByFoodCourt, getAllFoodCategories} = require('../models/foodStalls.model');

module.exports.getAllFoodCourts = async function (req, res, next) {
    try {
        const foodCourts = await getAllFoodCourts();
        res.status(200).json(foodCourts);
    } catch (error) {
        next(error);
    }
};

// Get stalls by food court ID
module.exports.getStallsByFoodCourt = async function (req, res, next) {

    try {

        const foodCourtId = Number(req.params.foodCourtId);

        // Validate food court ID
        if (!Number.isInteger(foodCourtId) || foodCourtId <= 0) {

            return res.status(400).json({
                message: 'Invalid food court ID'
            });

        }

        const stalls = await getStallsByFoodCourt(foodCourtId);

        res.status(200).json(stalls);

    } catch (error) {

        next(error);

    }

};

// Get all food categories
module.exports.getAllFoodCategories = async function (req, res, next) {

    try {

        const categories = await getAllFoodCategories();

        res.status(200).json(categories);

    } catch (error) {

        next(error);

    }

};