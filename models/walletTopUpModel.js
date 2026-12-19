
const mongoose = require("mongoose");

const walletTopUpSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        amountPaise: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isSafeInteger,
                message: "Top-up amount must be a safe integer"
            }
        },

        status: {
            type: String,
            enum: ["PENDING", "COMPLETED", "FAILED"],
            default: "PENDING",
            required: true
        },

        razorpayOrderId: {
            type: String,
            default: null,
            trim: true
        },

        razorpayPaymentId: {
            type: String,
            default: null,
            trim: true
        },

        completedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

walletTopUpSchema.index({ userId: 1, createdAt: -1 });

walletTopUpSchema.index(
    { razorpayOrderId: 1 },
    {
        unique: true,
        partialFilterExpression: {
            razorpayOrderId: { $type: "string" }
        }
    }
);

walletTopUpSchema.index(
    { razorpayPaymentId: 1 },
    {
        unique: true,
        partialFilterExpression: {
            razorpayPaymentId: { $type: "string" }
        }
    }
);

module.exports = mongoose.model("WalletTopUp", walletTopUpSchema);
