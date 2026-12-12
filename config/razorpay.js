
const Razorpay = require("razorpay");

// Check whether Razorpay credentials are available.
if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error("Razorpay API credentials are missing in environment variables.");
}

// Initialize Razorpay SDK.
const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
});

module.exports = razorpay;
