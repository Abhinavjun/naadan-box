
const express = require("express");

const router = express.Router();

const cartController = require("../controllers/cartController");
const { isAuthenticated } = require("../middleware/authMiddleware");







router.get(
    "/page",
    isAuthenticated,
    cartController.renderCartPage
);



// ADD PRODUCT TO CART
router.post(
    "/add",
    isAuthenticated,
    cartController.addToCart
);




// GET ALL CART ITEMS
router.get(
    "/",
    isAuthenticated,
    cartController.getCart
);

// UPDATE CART ITEM QUANTITY
router.patch(
    "/:cartItemId",
    isAuthenticated,
    cartController.updateCartQuantity
);

// REMOVE CART ITEM
router.delete(
    "/:cartItemId",
    isAuthenticated,
    cartController.removeCartItem
);

// VALIDATE CART BEFORE CHECKOUT
router.post(
    "/validate-checkout",
    isAuthenticated,
    cartController.validateCartForCheckout
);

module.exports = router;
