const express = require("express");

const router = express.Router();

const orderController = require("../controllers/orderController") ;

const { isAuthenticated } = require("../middleware/authMiddleware");
const { noCache } = require("../middleware/cacheMiddleware");


router.get("/orders", isAuthenticated, noCache,orderController.loadMyOrders);


router.get("/orders/:orderId/success", isAuthenticated, noCache, orderController.loadOrderSuccess);


router.get("/orders/:orderId", isAuthenticated, noCache, orderController.loadOrderDetails);



router.post(
    "/orders/razorpay/create",
    isAuthenticated,
    orderController.createRazorpayOrder
);

router.post("/orders/razorpay/verify", isAuthenticated, orderController.verifyRazorpayPayment);


module.exports = router;