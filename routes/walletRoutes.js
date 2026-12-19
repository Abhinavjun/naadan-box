
const express = require("express");
const router = express.Router();

const { isAuthenticated } = require("../middleware/authMiddleware");

const walletController = require("../controllers/walletController");
const walletTopUpController = require("../controllers/walletTopUpController");


router.get(
    "/",
    isAuthenticated,
    walletController.loadWallet
);



router.get(
    "/transactions",
    isAuthenticated,
    walletController.loadWalletTransactions
);



router.post(
    "/topup",
    isAuthenticated,
    walletTopUpController.createTopUp
);


router.post(
    "/topup/:topUpId/order",
    isAuthenticated,
    walletTopUpController.createTopUpGatewayOrder
);


router.post(
    "/topup/:topUpId/verify",
    isAuthenticated,
    walletTopUpController.verifyTopUpPayment
);




module.exports = router;
