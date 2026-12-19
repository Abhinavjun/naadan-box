const cartService = require("../services/cartService");
const ValidationError = require("../utils/validationError");



const addToCart = async (req, res, next) => {
    try {
        const userId = req.session.userId;

        const { variantId, quantity = 1 } = req.body;

        const cartItem = await cartService.addToCartService(
            userId,
            variantId,
            quantity
        );

        return res.status(200).json({
            success: true,
            message: "Product added to cart successfully.",
            data: cartItem
        });

    } catch (error) {

        if (error instanceof ValidationError) {
            return res.status(error.statusCode || 400).json({
                success: false,
                message: error.message,
                errors: error.errors
            });
        }

        return next(error);
    }
};





const removeCartItem = async (req, res, next) => {
    try {
        const userId = req.session.userId;
        const { cartItemId } = req.params;

        await cartService.removeCartItemService(
            userId,
            cartItemId
        );

        return res.status(200).json({
            success: true,
            message: "Product removed from cart successfully."
        });

    } catch (error) {

        if (error instanceof ValidationError) {
            return res.status(error.statusCode || 400).json({
                success: false,
                message: error.message,
                errors: error.errors
            });
        }

        return next(error);
    }
};





const updateCartQuantity = async (req, res, next) => {
    try {
        const userId = req.session.userId;
        const { cartItemId } = req.params;
        const { quantity } = req.body;

        const updatedCartItem =
            await cartService.updateCartQuantityService(
                userId,
                cartItemId,
                quantity
            );

        return res.status(200).json({
            success: true,
            message: "Cart quantity updated successfully.",
            data: updatedCartItem
        });

    } catch (error) {

        if (error instanceof ValidationError) {
            return res.status(error.statusCode || 400).json({
                success: false,
                message: error.message,
                errors: error.errors
            });
        }

        return next(error);
    }
};







const getCart = async (req, res, next) => {
    try {
        const userId = req.session.userId;

        const {cartItems, cartTotals} = await cartService.getCartItemsService(userId);

        return res.status(200).json({
            success: true,
            message: "Cart retrieved successfully.",
            data: {cartItems , cartTotals}
        });

    } catch (error) {
        return next(error);
    }
};






const validateCartForCheckout = async (req, res, next) => {
    try {
        const userId = req.session.userId;

        const cartItems =
            await cartService.validateCartForCheckoutService(userId);

        return res.status(200).json({
            success: true,
            message: "Your cart is ready for checkout.",
            data: cartItems
        });

    } catch (error) {

        if (error instanceof ValidationError) {
            return res.status(error.statusCode || 400).json({
                success: false,
                message: error.message,
                errors: error.errors
            });
        }

        return next(error);
    }
};






const renderCartPage = async (req, res, next) => {
    try {
        const userId = req.session.userId;

        const {cartItems, cartTotals} = await cartService.getCartItemsService(userId);

        return res.render("user/cart", {
            pageTitle: "My Cart",
            cartItems , cartTotals
        });

    } catch (error) {
        return next(error);
    }
};







module.exports = {
    addToCart,
    removeCartItem,
    updateCartQuantity,
    getCart,
    validateCartForCheckout,
    renderCartPage
};
