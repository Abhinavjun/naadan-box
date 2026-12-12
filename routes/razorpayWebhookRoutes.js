const express = require("express");
const router = express.Router();

const razorpayWebhookController = require("../controllers/razorpayWebhookController");

router.post(
    "/",
    razorpayWebhookController.handleRazorpayWebhook
);

module.exports = router;