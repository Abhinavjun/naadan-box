
const express = require("express");
const passport = require("../config/passport");
const router = express.Router();

const userController = require("../controllers/userController");
const checkoutController = require("../controllers/checkoutController");
const orderController = require("../controllers/orderController");


const pendingActionController = require("../controllers/pendingActionController");

const { isGuest } = require("../middleware/guestMiddleware");
const { isAuthenticated } = require("../middleware/authMiddleware");
const { noCache } = require("../middleware/cacheMiddleware");

// ============================================
// HOME - PUBLIC ACCESS
// ============================================

router.get("/", noCache, userController.loadHome);

// ============================================
// ABOUT & CONTACT - PUBLIC ACCESS
// ============================================

router.get("/about", (req, res) => {
    res.render("user/about", {
        pageTitle: "About Us | Naadan Box"
    });
});

router.get("/contact", (req, res) => {
    res.render("user/contact", {
        pageTitle: "Contact Us | Naadan Box"
    });
});

// ============================================
// PENDING ACTION - GUEST AUTHENTICATION FLOW
// ============================================

// Save the guest's intended action before redirecting to login.
router.post(
    "/auth/pending-action",
    pendingActionController.savePendingAction
);

// Execute the saved action after successful authentication.
router.get(
    "/auth/complete-pending-action",
    isAuthenticated,
    pendingActionController.completePendingAction
);

// ============================================
// PRODUCT LISTING - PUBLIC ACCESS
// ============================================

router.get("/products", userController.loadProductListing);
router.get("/veg", userController.loadProductListing);
router.get("/non-veg", userController.loadProductListing);

// ============================================
// PRODUCT DETAILS - PUBLIC ACCESS
// ============================================

router.get(
    "/product/:productId",
    userController.loadProductDetails
);

// ============================================
// SIGNUP
// ============================================

router.get(
    "/signup",
    isGuest,
    noCache,
    userController.loadSignup
);

router.post(
    "/signup",
    isGuest,
    userController.signup
);

// ============================================
// SIGNUP OTP VERIFICATION
// ============================================

router.get(
    "/verify-otp",
    isGuest,
    noCache,
    userController.loadVerifyOtp
);

router.post(
    "/verify-otp",
    isGuest,
    userController.verifyOtp
);

router.post(
    "/resend-otp",
    isGuest,
    userController.resendOtp
);

// ============================================
// LOGIN
// ============================================

router.get(
    "/login",
    isGuest,
    noCache,
    userController.loadLogin
);

router.post(
    "/login",
    isGuest,
    userController.login
);

// ============================================
// FORGOT PASSWORD
// ============================================

router.get(
    "/forgot-password",
    isGuest,
    noCache,
    userController.loadForgotPassword
);

router.post(
    "/forgot-password",
    isGuest,
    userController.forgotPassword
);

// ============================================
// FORGOT PASSWORD OTP
// ============================================

router.get(
    "/forgot-password/verify-otp",
    isGuest,
    noCache,
    userController.loadForgotPasswordOtp
);

router.post(
    "/forgot-password/verify-otp",
    isGuest,
    userController.verifyForgotPasswordOtp
);

router.post(
    "/forgot-password/resend-otp",
    isGuest,
    userController.resendForgotPasswordOtp
);

// ============================================
// RESET PASSWORD
// ============================================

router.get(
    "/forgot-password/reset-password",
    isGuest,
    noCache,
    userController.loadResetPassword
);

router.post(
    "/forgot-password/reset-password",
    isGuest,
    userController.resetPassword
);

// ============================================
// ACCOUNT STATUS - PROTECTED
// ============================================

router.get(
    "/account-status",
    isAuthenticated,
    userController.checkAccountStatus
);

// ============================================
// CHECKOUT - PROTECTED
// ============================================

router.get(
    "/checkout",
    isAuthenticated,
    noCache,
    checkoutController.loadCheckout
);



router.post(
    "/checkout/place-order",
    isAuthenticated,
    checkoutController.placeOrder
);


router.post(
    "/checkout/create-razorpay-order",
    isAuthenticated,
    checkoutController.createRazorpayOrder
);


router.post(
    "/orders/retry-razorpay-payment",
    isAuthenticated,
    checkoutController.retryRazorpayPayment
);




router.post(
    "/checkout/apply-coupon",
    isAuthenticated,
    checkoutController.applyCoupon
);


router.post(
    "/checkout/remove-coupon",
    isAuthenticated,
    checkoutController.removeCoupon
);




// ============================================
// ORDER MANAGEMENT - PROTECTED
// ============================================

router.get(
    "/orders",
    isAuthenticated,
    noCache,
    orderController.loadMyOrders
);

router.get(
    "/orders/:orderId/success",
    isAuthenticated,
    noCache,
    orderController.loadOrderSuccess
);


router.get(
    "/orders/:orderId/failure",
    isAuthenticated,
    noCache,
    orderController.loadOrderFailure
);


router.get(
    "/orders/:orderId",
    isAuthenticated,
    noCache,
    orderController.loadOrderDetails
);


router.get(
    "/orders/:orderId/invoice",
    isAuthenticated,
    noCache,
    orderController.downloadInvoice
);



router.post(
    "/orders/razorpay/verify",
    isAuthenticated,
    orderController.verifyRazorpayPayment
);

// ============================================
// ORDER CANCELLATION - PROTECTED
// ============================================

router.post(
    "/orders/:orderId/cancel",
    isAuthenticated,
    orderController.cancelOrder
);

router.post(
    "/orders/:orderId/items/:itemId/cancel",
    isAuthenticated,
    orderController.cancelOrder
);




// ============================================
// LOGOUT - PROTECTED
// ============================================

router.post(
    "/logout",
    isAuthenticated,
    userController.logout
);

// ============================================
// GOOGLE AUTHENTICATION
// ============================================

router.get(
    "/auth/google",
    passport.authenticate("google", {
        scope: ["profile", "email"]
    })
);

// ============================================
// GOOGLE CALLBACK
// ============================================

router.get(
    "/auth/google/callback",

    passport.authenticate("google", {
        failureRedirect: "/login",
        session: false
    }),

    (req, res, next) => {

        // Preserve the guest's intended action before regenerating session.
        const pendingAction = req.session?.pendingAction;

        req.session.regenerate(error => {

            if (error) {
                console.error("Google session regeneration error:", error);
                return next(error);
            }

            // Set authenticated user details.
            req.session.userId = req.user._id.toString();

            req.session.user = {
                id: req.user._id.toString(),
                name: req.user.name,
                email: req.user.email
            };

            // Restore the pending action in the new session.
            if (pendingAction) {
                req.session.pendingAction = pendingAction;
            }

            // Save the new session before redirecting.
            req.session.save(error => {

                if (error) {
                    console.error("Google session save error:", error);
                    return next(error);
                }

                // Continue the intended action if one exists.
                return res.redirect(
                    pendingAction
                        ? "/auth/complete-pending-action"
                        : "/"
                );
            });
        });
    }
);

// ============================================
// EXPORT ROUTER
// ============================================

module.exports = router;
