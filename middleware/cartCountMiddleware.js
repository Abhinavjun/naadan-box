const mongoose = require("mongoose");
const Cart = require("../models/cartModel");

const cartCountMiddleware = async (req, res, next) => {
    try {
        // Default cart count for guests.
        res.locals.cartCount = 0;

        // Only fetch cart count for logged-in users.
        if (!req.session?.userId) {
            return next();
        }

        const cartSummary = await Cart.aggregate([
            {
                $match: {
                    userId: new mongoose.Types.ObjectId(req.session.userId)
                }
            },
            {
                $group: {
                    _id: null,
                    totalQuantity: { $sum: "$quantity" }
                }
            }
        ]);

        res.locals.cartCount =
            cartSummary[0]?.totalQuantity || 0;

        return next();

    } catch (error) {
        return next(error);
    }
};

module.exports = cartCountMiddleware;