const Wishlist = require("../models/wishlistModel");

const wishlistCountMiddleware = async (req, res, next) => {
    try {
        res.locals.wishlistCount = 0;

        if (!req.session?.userId) {
            return next();
        }

        const wishlistCount = await Wishlist.countDocuments({
            userId: req.session.userId
        });

        res.locals.wishlistCount = wishlistCount;

        return next();

    } catch (error) {
        return next(error);
    }
};

module.exports = wishlistCountMiddleware;