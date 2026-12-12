
const mongoose = require("mongoose");

const offerUsageSchema = new mongoose.Schema(
    {
        offerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Offer",
            required: [true, "Offer is required"],
            immutable: true
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "User is required"],
            immutable: true
        },

        orderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Order",
            required: [true, "Order is required"],
            immutable: true
        },

        status: {
            type: String,
            enum: {
                values: ["RESERVED", "CONSUMED", "RELEASED"],
                message: "Invalid offer usage status"
            },
            default: "RESERVED",
            required: true
        },

        reservedAt: {
            type: Date,
            default: Date.now,
            required: true,
            immutable: true
        },

        consumedAt: {
            type: Date,
            default: null
        },

        releasedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true,
        strict: true
    }
);


// Validate status timestamps before saving.
offerUsageSchema.pre("validate", function () {

    // Consumed usage must have a consumption timestamp.
    if (
        this.status === "CONSUMED" &&
        !this.consumedAt
    ) {
        this.invalidate(
            "consumedAt",
            "Consumption date is required for consumed usage."
        );
    }

    // Released usage must have a release timestamp.
    if (
        this.status === "RELEASED" &&
        !this.releasedAt
    ) {
        this.invalidate(
            "releasedAt",
            "Release date is required for released usage."
        );
    }

    // Reserved usage must not have a consumption or release timestamp.
    if (
        this.status === "RESERVED" &&
        (this.consumedAt || this.releasedAt)
    ) {
        this.invalidate(
            "status",
            "Reserved usage cannot have consumption or release timestamps."
        );
    }

    // Consumed usage must not have a release timestamp.
    if (
        this.status === "CONSUMED" &&
        this.releasedAt
    ) {
        this.invalidate(
            "releasedAt",
            "Consumed usage cannot have a release timestamp."
        );
    }

    // Released usage must not have a consumption timestamp.
    if (
        this.status === "RELEASED" &&
        this.consumedAt
    ) {
        this.invalidate(
            "consumedAt",
            "Released usage cannot have a consumption timestamp."
        );
    }
});


// Prevent duplicate usage records for the same offer and order.
offerUsageSchema.index(
    {
        offerId: 1,
        orderId: 1
    },
    {
        unique: true
    }
);


// Find usage records for a customer's offer usage limit.
offerUsageSchema.index({
    offerId: 1,
    userId: 1,
    status: 1
});


// Find offer usage records associated with an order.
offerUsageSchema.index({
    orderId: 1
});


module.exports = mongoose.model("OfferUsage", offerUsageSchema);
