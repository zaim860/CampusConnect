const ProfileModel = require('../models/profile.model');

// 1. Fetches only the user's profile and wallet
async function getProfileData(req, res, next) {
    try {
        const memberId = req.session?.memberId;
        if (!memberId) return res.status(401).json({ error: "Please log in." });

        const user = await ProfileModel.getMemberProfile(memberId);
        if (!user) return res.status(404).json({ error: "User not found" });

        res.json({ user });
    } catch (error) {
        next(error);
    }
}

// 2. Fetches orders based on the query parameter from the frontend
async function getProfileOrders(req, res, next) {
    try {
        const memberId = req.session?.memberId;
        if (!memberId) return res.status(401).json({ error: "Please log in." });

        let statuses = req.query.statuses;
        if (!statuses) {
            statuses = ['PREPARING']; // Default
        } else {
            statuses = statuses.split(',');
        }

        const orders = await ProfileModel.getMemberOrdersByStatus(memberId, statuses);
        res.json({ orders });
    } catch (error) {
        next(error);
    }
}

// 3. Handles the Base64 image
async function uploadProfilePic(req, res, next) {
    try {
        const memberId = req.session?.memberId;
        if (!memberId) return res.status(401).json({ error: "Please log in." });

        const imageBase64 = req.body?.imageBase64;
        if (!imageBase64) {
            return res.status(400).json({ error: "No image provided or JSON parsing failed." });
        }

        const updatedUser = await ProfileModel.updateProfilePicture(memberId, imageBase64);
        if (!updatedUser) {
            return res.status(500).json({ error: "Failed to update database. Member may not exist." });
        }

        res.json({ success: true, profile_picture: updatedUser.profile_picture });
    } catch (error) {
        console.error("Upload Error in Controller:", error);
        next(error);
    }
}

module.exports = { getProfileData, getProfileOrders, uploadProfilePic };