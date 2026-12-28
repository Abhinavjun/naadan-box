
const mongoose = require("mongoose");

const referralSchema = new mongoose.Schema(
    {
        referrerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        referredUserId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true
        },

        referralCode: {
            type: String,
            required: true,
            trim: true,
            uppercase: true
        },

        referrerRewardPaise: {
            type: Number,
            required: true,
            default: 10000,
            min: 1,
            validate: {
                validator: Number.isSafeInteger,
                message: "Invalid referrer reward amount."
            }
        },

        referredUserRewardPaise: {
            type: Number,
            required: true,
            default: 10000,
            min: 1,
            validate: {
                validator: Number.isSafeInteger,
                message: "Invalid referred user reward amount."
            }
        },

        referrerTransactionId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "WalletTransaction",
            default: null
        },

        referredUserTransactionId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "WalletTransaction",
            default: null
        },

        status: {
            type: String,
            enum: ["REWARDED"],
            default: "REWARDED",
            required: true
        },

        rewardedAt: {
            type: Date,
            default: Date.now,
            required: true
        }
    },
    {
        timestamps: true
    }
);


// Useful for retrieving a user's referral history.
referralSchema.index({
    referrerId: 1,
    createdAt: -1
});

module.exports = mongoose.model("Referral", referralSchema);
