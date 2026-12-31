
const mongoose = require("mongoose");

const RETURN_REASONS = [
    "Damaged product received",
    "Wrong product delivered",
    "Product packaging damaged",
    "Product quality issue",
    "Expired product received",
    "Missing product or quantity",
    "Other"
];

// Selected order item details
const returnItemSchema = new mongoose.Schema(
    {
        orderItemId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "OrderItem",
            required: true
        },

        reason: {
            type: String,
            enum: RETURN_REASONS,
            required: true,
            trim: true
        },

        additionalDetails: {
            type: String,
            required: true,
            trim: true,
            minlength: 10,
            maxlength: 500
        }
    },
    {
        _id: false
    }
);

const returnRequestSchema = new mongoose.Schema(
    {
        orderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Order",
            required: true
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        items: {
            type: [returnItemSchema],
            required: true,
            validate: {
                validator: value =>
                    Array.isArray(value) && value.length > 0,
                message: "At least one return item is required."
            }
        },

        status: {
            type: String,
            enum: ["Requested", "Approved", "Rejected", "Refunded"],
            default: "Requested",
            required: true
        },

        rejectionReason: {
            type: String,
            trim: true,
            maxlength: 500,
            default: null
        },

        requestedAt: {
            type: Date,
            default: Date.now,
            required: true
        },

        reviewedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true,
        strict: true
    }
);

// Customer return-request history
returnRequestSchema.index({
    userId: 1,
    requestedAt: -1
});

// Admin order-specific return-request lookup
returnRequestSchema.index({
    orderId: 1,
    requestedAt: -1
});

module.exports = mongoose.model(
    "ReturnRequest",
    returnRequestSchema
);
