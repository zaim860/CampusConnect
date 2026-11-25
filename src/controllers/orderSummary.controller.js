const { getOrderById, getOrderItems, getOrderTransactions, cancelOrder } = require('../models/orderSummary.model');

// Get order summary by order ID
module.exports.getOrderSummary = async function (req, res, next) {

    try {

        const memberId = req.session?.memberId;

        if (!memberId) {
            return res.status(401).json({ error: "Please log in first." });
        }

        const orderId = parseInt(req.params.orderId);

        if (!orderId) {
            return res.status(400).json({ error: "A valid order ID is required." });
        }

        const order = await getOrderById(orderId, memberId);

        if (!order) {
            return res.status(404).json({ error: "Order not found." });
        }

        const items = await getOrderItems(orderId);
        const transactions = await getOrderTransactions(orderId);

        let totalQuantity = 0;
        let subtotalAmount = 0;

        const formattedItems = items.map(item => {

            const unitPrice = parseFloat(item.unit_price);
            const subTotal = parseFloat(item.subtotal);

            totalQuantity += item.quantity;
            subtotalAmount += subTotal;

            return {
                orderItemId: item.order_item_id,
                foodId: item.food_id,
                foodName: item.food_name,
                foodImage: item.food_image || null,
                stallName: item.stall_name,
                stallLocation: item.stall_location || '',
                foodCourtName: item.food_court_name,
                quantity: item.quantity,
                unitPrice: unitPrice,
                subTotal: subTotal,
                remarks: item.remarks || ''
            };

        });

        // Every food court in this order, without repeats (e.g. ["FC1", "FC2"])
        const collectionPoints = [...new Set(items.map(item => item.food_court_name))];

        // Find the purchase and refund transactions for this order (if any)
        const purchase = transactions.find(trsc => trsc.trsc_type === 'PURCHASE');
        const refund = transactions.find(trsc => trsc.trsc_type === 'REFUND');

        res.status(200).json({
            order: {
                orderId: order.order_id,
                orderDate: order.order_date,
                status: order.status,
                totalAmount: parseFloat(order.total_amount)
            },
            items: formattedItems,
            summary: {
                itemCount: formattedItems.length,
                totalQuantity,
                subtotalAmount,
                collectionPoints
            },
            payment: {
                paidAmount: purchase ? Math.abs(parseFloat(purchase.trsc_amt)) : null,
                paidDate: purchase ? purchase.date_of_trsc : null,
                refundAmount: refund ? Math.abs(parseFloat(refund.trsc_amt)) : null,
                refundDate: refund ? refund.date_of_trsc : null
            }
        });

    } catch (error) {

        next(error);

    }

};

// Cancel order by order ID and refund the wallet (only if it is still preparing)
module.exports.cancelOrder = async function (req, res, next) {

    try {

        const memberId = req.session?.memberId;

        if (!memberId) {
            return res.status(401).json({ error: "Please log in first." });
        }

        const orderId = parseInt(req.params.orderId);

        if (!orderId) {
            return res.status(400).json({ error: "A valid order ID is required." });
        }

        const result = await cancelOrder(orderId, memberId);

        const message = result.refundAmount > 0
            ? `Order cancelled. $${result.refundAmount.toFixed(2)} has been refunded to your wallet.`
            : "Order cancelled.";

        res.status(200).json({ message: message, ...result });

    } catch (error) {

        // "Order not found" (404) or "can't be cancelled" (400) from the model
        if (error.statusCode) {
            return res.status(error.statusCode).json({ error: error.message });
        }

        next(error);

    }

};