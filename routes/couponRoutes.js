const express = require("express");
const couponController = require("../controllers/couponController");

const { isAdminAuthenticated } = require("../middleware/adminMiddleware");

const router = express.Router();


// Create coupon
router.post("/", isAdminAuthenticated, couponController.createCoupon);


// Get coupons
router.get("/", isAdminAuthenticated, couponController.getCoupons);


// Get coupon by ID
router.get("/:couponId", isAdminAuthenticated, couponController.getCouponById);


// Update coupon
router.patch("/:couponId", isAdminAuthenticated, couponController.updateCoupon);


// Deactivate coupon
router.patch("/:couponId/deactivate", isAdminAuthenticated, couponController.deactivateCoupon);


module.exports = router;