
const mongoose = require("mongoose");

const cartService = require("../services/cartService");
const wishlistService = require("../services/wishlistService");
const ValidationError = require("../utils/validationError");

const PENDING_ACTION_TTL = 15 * 60 * 1000;
const MAX_CART_QUANTITY = 10;

const isValidObjectId = (id) => {
    return typeof id === "string" &&
        /^[a-fA-F0-9]{24}$/.test(id) &&
        mongoose.Types.ObjectId.isValid(id);
};

// Save the guest's intended action in their session.
const savePendingAction = (req, res, next) => {
    try {
        if (req.session.userId) {
            return res.status(409).json({
                success: false,
                message: "You are already logged in."
            });
        }

        const { action, productId, variantId, quantity } = req.body || {};

        if (!isValidObjectId(productId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product."
            });
        }

        let pendingAction;

        if (action === "add-to-cart") {
            if (!isValidObjectId(variantId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid product variant."
                });
            }

            if (
                !Number.isSafeInteger(quantity) ||
                quantity < 1 ||
                quantity > MAX_CART_QUANTITY
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid product quantity."
                });
            }

            pendingAction = {
                type: "add-to-cart",
                productId,
                variantId,
                quantity,
                createdAt: Date.now()
            };

        } else if (action === "add-to-wishlist") {
            pendingAction = {
                type: "add-to-wishlist",
                productId,
                createdAt: Date.now()
            };

        } else {
            return res.status(400).json({
                success: false,
                message: "Unsupported action."
            });
        }

        
        // saving pending action to the session 
        req.session.pendingAction = pendingAction;

        return req.session.save((error) => {
            if (error) return next(error);

            return res.status(200).json({
                success: true,
                message: "Your action has been saved."
            });
        });

    } catch (error) {
        return next(error);
    }
};

// Execute the saved action after authentication.



const completePendingAction = async (req, res, next) => {
    const pendingAction = req.session.pendingAction;

    if (!pendingAction) {
        return res.redirect("/");
    }

    const {
        type,
        productId,
        variantId,
        quantity,
        createdAt
    } = pendingAction;

    const productUrl = isValidObjectId(productId)
        ? `/product/${productId}`
        : "/";

    // Reject expired or malformed actions.
    if (
        !Number.isFinite(createdAt) ||
        Date.now() - createdAt > PENDING_ACTION_TTL ||
        Date.now() < createdAt
    ) {
        delete req.session.pendingAction;

        return req.session.save((error) => {
            if (error) return next(error);
            return res.redirect(productUrl);
        });
    }

    // Consume the action before executing it. This prevents the same action being repeated on page refresh.
    delete req.session.pendingAction;

    try {
        await new Promise((resolve, reject) => {
            req.session.save((error) => {
                if (error) return reject(error);
                resolve();
            });
        });

        if (type === "add-to-cart") {
            if (
                !isValidObjectId(variantId) ||
                !Number.isSafeInteger(quantity) ||
                quantity < 1 ||
                quantity > MAX_CART_QUANTITY
            ) {
                return res.redirect(productUrl);
            }

            await cartService.addToCartService(
                req.session.userId,
                variantId,
                quantity
            );

            return res.redirect("/api/cart/page");
        }

        if (type === "add-to-wishlist") {
            await wishlistService.addToWishlistService(
                req.session.userId,
                productId
            );

            return res.redirect("/api/wishlist/page");
        }

        return res.redirect("/");

    } catch (error) {
        
        if (error instanceof ValidationError) {
    console.warn("Pending action could not be completed:", error.message);

    req.session.pendingActionError =
        "Sorry, this product is currently out of stock or unavailable. Please check the available stock.";

    return req.session.save((saveError) => {
        if (saveError) {
            return next(saveError);
        }

        return res.redirect(productUrl);
    });
}
    } 
};

module.exports = {
    savePendingAction,
    completePendingAction
};
