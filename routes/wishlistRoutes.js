
const express = require("express");
const router = express.Router();

const wishlistController = require("../controllers/wishlistController");
const { isAuthenticated } = require("../middleware/authMiddleware");




router.get(
    "/page",
    isAuthenticated,
    wishlistController.renderWishlistPage
);
// Get wishlist products
router.get("/", isAuthenticated, wishlistController.getWishlist);

// Add product to wishlist
router.post("/add", isAuthenticated, wishlistController.addToWishlist);


router.post("/move-to-cart",isAuthenticated,wishlistController.moveWishlistItemToCart);

// Remove product from wishlist
router.delete("/:productId", isAuthenticated, wishlistController.removeFromWishlist);

module.exports = router;


