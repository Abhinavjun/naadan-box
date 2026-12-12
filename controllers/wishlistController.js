const wishlistService = require("../services/wishlistService");
const ValidationError = require("../utils/validationError");


const addToWishlist = async (req, res, next) => {
    try {
        const { productId } = req.body;
        const userId = req.session.userId;

        const wishlistItem = await wishlistService.addToWishlistService(
            userId,
            productId
        );

        return res.status(201).json({
            success: true,
            message: "Product added to your wishlist.",
            wishlistItem
        });

    } catch (error) {
        if (error instanceof ValidationError) {
            return res.status(error.statusCode || 400).json({
                success: false,
                errors: error.errors || error.message
            });
        }

        // Handle duplicate-key race condition.
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This product is already in your wishlist."
            });
        }

        return next(error);
    }
};


const removeFromWishlist = async (req, res, next) => {
    try {
        const { productId } = req.params;
        const userId = req.session.userId;

        await wishlistService.removeFromWishlistService(
            userId,
            productId
        );

        return res.status(200).json({
            success: true,
            message: "Product removed from your wishlist."
        });

    } catch (error) {
        if (error instanceof ValidationError) {
            return res.status(error.statusCode || 400).json({
                success: false,
                errors: error.errors || error.message
            });
        }

        return next(error);
    }
};


const getWishlist = async (req, res, next) => {
    try {
        const userId = req.session.userId;

        const wishlistItems = await wishlistService.getWishlistService(
            userId
        );

        return res.status(200).json({
            success: true,
            wishlistItems
        });

    } catch (error) {
        return next(error);
    }
};





const renderWishlistPage = async (req, res, next) => {
    try {
        const wishlistItems = await wishlistService.getWishlistService(
            req.session.userId
        );

        return res.render("user/wishlist", {
            pageTitle: "My Wishlist",
            wishlistItems
        });
    } catch (error) {
        return next(error);
    }
};








const moveWishlistItemToCart = async (req, res, next) => {

    try {
        const { productId, variantId, quantity } = req.body;

        const userId = req.session.userId;

        const cartItem = await wishlistService.moveWishlistItemToCartService(
            userId,
            productId,
            variantId,
            quantity
        );

        return res.status(200).json({
            success: true,
            message: "Product moved to your cart successfully.",
            cartItem
        });

    } catch (error) {

        if (error instanceof ValidationError) {
            return res.status(error.statusCode || 400).json({
                success: false,
                message: error.message,
                errors: error.errors
            });
        }

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This product variant already exists in your cart. Please refresh your cart."
            });
        }

        return next(error);
    }
};







module.exports = {
    addToWishlist,
    removeFromWishlist,
    getWishlist,
    renderWishlistPage,
    moveWishlistItemToCart
};
