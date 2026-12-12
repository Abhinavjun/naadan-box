
const express = require("express");

const router = express.Router();

const orderController = require("../controllers/orderController");
const returnController = require("../controllers/returnController");

const { isAuthenticated } = require("../middleware/authMiddleware");
const { noCache } = require("../middleware/cacheMiddleware");


router.get("/orders", isAuthenticated, noCache, orderController.loadMyOrders);


router.get("/orders/:orderId/success", isAuthenticated, noCache, orderController.loadOrderSuccess);


router.get("/orders/:orderId", isAuthenticated, noCache, orderController.loadOrderDetails);


// Submit a return request
router.post("/orders/:orderId/return", isAuthenticated, noCache, returnController.createReturnRequest);


module.exports = router;
