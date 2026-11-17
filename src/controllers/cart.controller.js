const CartModel = require('../models/cart.model');

async function getCartSummary(req, res, next) {
    try {
        const memberId = 1; 
        const cart = await CartModel.getOrCreateCart(memberId);
        const items = await CartModel.getCartItems(cart.cart_id);
        const suggestions = await CartModel.getSuggestedSnacks();
        
        let totalCheckoutPrice = 0;
        let totalQuantity = 0;

        const formattedItems = items.map(item => {
            const unitPrice = parseFloat(item.price);
            const subTotal = item.quantity * unitPrice;
            totalCheckoutPrice += subTotal;
            totalQuantity += item.quantity;

            return {
                cartItemId: item.cart_item_id,
                foodName: item.food_name,
                // Default image if null
                foodImage: item.food_image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=150&q=80',
                stallInfo: `${item.stall_name} • ${item.food_court_name}`,
                remarks: item.remarks || '',
                unitPrice: unitPrice,
                quantity: item.quantity,
                subTotal: subTotal
            };
        });

        res.status(200).json({ items: formattedItems, suggestions, summary: { totalQuantity, totalCheckoutPrice } });
    } catch (error) { next(error); }
}

async function updateCartRemarks(req, res, next) {
    try {
        const memberId = 1;
        const cartItemId = parseInt(req.body.cartItemId);
        const remarks = req.body.remarks;

        const cart = await CartModel.getOrCreateCart(memberId);
        await CartModel.updateItemRemarks(cartItemId, cart.cart_id, remarks);
        
        res.status(200).json({ message: "Remarks saved." });
    } catch (error) { next(error); }
}

async function updateCartItem(req, res, next) {
    try {
        const memberId = 1;
        const cartItemId = parseInt(req.body.cartItemId);
        const quantity = parseInt(req.body.quantity);
        if (quantity <= 0) return res.status(400).json({ error: "Quantity > 0" });
        const cart = await CartModel.getOrCreateCart(memberId);
        await CartModel.updateItemQuantity(cartItemId, cart.cart_id, quantity);
        res.status(200).json({ message: "Updated" });
    } catch (error) { next(error); }
}

async function deleteCartItem(req, res, next) {
    try {
        const memberId = 1;
        const cartItemId = parseInt(req.body.cartItemId);
        const cart = await CartModel.getOrCreateCart(memberId);
        await CartModel.deleteItem(cartItemId, cart.cart_id);
        res.status(200).json({ message: "Deleted" });
    } catch (error) { next(error); }
}

async function addToCart(req, res, next) {
    try {
        const memberId = 1; // Hardcoded for Sprint 2
        const foodId = parseInt(req.body.foodId);
        const quantity = parseInt(req.body.quantity) || 1;

        if (!foodId) return res.status(400).json({ error: "Food ID is required." });

        const cart = await CartModel.getOrCreateCart(memberId);
        // Capture the returned cartItemId from the model
        const cartItemId = await CartModel.addItemToCart(cart.cart_id, foodId, quantity);

        // Send the cartItemId back to the frontend
        res.status(200).json({ message: "Item added to cart successfully.", cartItemId: cartItemId });
    } catch (error) { 
        next(error); 
    }
}

module.exports = { 
    getCartSummary, 
    addToCart,
    updateCartItem, 
    updateCartRemarks, 
    deleteCartItem 
};