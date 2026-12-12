
const mongoose = require("mongoose");

const returnRequestSchema = new mongoose.Schema({

    orderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Order",
        required: true,
        unique: true
    },

    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    reason: {
        type: String,
        enum: [
            "Damaged product received",
            "Wrong product delivered",
            "Product packaging damaged",
            "Product quality issue",
            "Expired product received",
            "Missing product or quantity",
            "Other"
        ],
        required: true,
        trim: true
    },

    additionalDetails: {
        type: String,
        required: true,
        trim: true,
        minlength: 10,
        maxlength: 500
    },

    status: {
        type: String,
        enum: ["Requested", "Approved", "Rejected"],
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
    },

    requestHistory: [
        {
            reason: {
                type: String,
                enum: [
                    "Damaged product received",
                    "Wrong product delivered",
                    "Product packaging damaged",
                    "Product quality issue",
                    "Expired product received",
                    "Missing product or quantity",
                    "Other"
                ],
                required: true
            },

            additionalDetails: {
                type: String,
                required: true,
                trim: true,
                minlength: 10,
                maxlength: 500
            },

            status: {
                type: String,
                enum: ["Requested", "Approved", "Rejected"],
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
                required: true
            },

            reviewedAt: {
                type: Date,
                default: null
            }
        }
    ]

}, {
    timestamps: true,
    strict: true
});

returnRequestSchema.index({
    userId: 1,
    requestedAt: -1
});

module.exports = mongoose.model(
    "ReturnRequest",
    returnRequestSchema
);
