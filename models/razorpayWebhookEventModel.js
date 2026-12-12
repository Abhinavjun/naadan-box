
const mongoose = require("mongoose");

const razorpayWebhookEventSchema = new mongoose.Schema(
    {
        eventId: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

        eventType: {
            type: String,
            required: true,
            trim: true
        },

        processedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model(
    "RazorpayWebhookEvent",
    razorpayWebhookEventSchema
);
