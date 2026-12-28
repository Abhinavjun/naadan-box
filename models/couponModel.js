
const mongoose = require("mongoose");

const couponSchema = new mongoose.Schema(
    {
        code: {
            type: String,
            required: [true, "Coupon code is required"],
            trim: true,
            uppercase: true,
            minlength: [3, "Coupon code must contain at least 3 characters"],
            maxlength: [30, "Coupon code cannot exceed 30 characters"],
            match: [
                /^[A-Z0-9_-]+$/,
                "Coupon code can contain only letters, numbers, hyphens and underscores."
            ]
        },

        discountType: {
            type: String,
            required: [true, "Discount type is required"],
            enum: {
                values: ["PERCENTAGE", "FIXED"],
                message: "Discount type must be PERCENTAGE or FIXED"
            }
        },

        discountValue: {
            type: Number,
            required: [true, "Discount value is required"],
            min: [0.01, "Discount value must be greater than zero"],
            validate: {
                validator: Number.isFinite,
                message: "Discount value must be a valid number"
            }
        },

        minimumPurchaseAmount: {
            type: Number,
            default: 0,
            min: [0, "Minimum purchase amount cannot be negative"]
        },

        maximumDiscountAmount: {
            type: Number,
            default: null,
            min: [1, "Maximum discount amount must be greater than zero"]
        },

        startDate: {
            type: Date,
            required: [true, "Coupon start date is required"]
        },

        endDate: {
            type: Date,
            required: [true, "Coupon expiry date is required"]
        },

        isActive: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true,
        strict: true
    }
);


// Validate coupon details before saving.
couponSchema.pre("validate", function () {

    // Validate discount type and value.
    if (
        this.discountType === "PERCENTAGE" &&
        this.discountValue > 100
    ) {
        this.invalidate(
            "discountValue",
            "Percentage discount cannot exceed 100%."
        );
    }

    if (Number.isFinite(this.discountValue)) {

        if (
            this.discountType === "FIXED" &&
            !Number.isSafeInteger(this.discountValue)
        ) {
            this.invalidate(
                "discountValue",
                "Fixed discount must be stored as a whole number in paise."
            );
        }

        if (
            this.discountType === "PERCENTAGE" &&
            Math.round(this.discountValue * 100) !== this.discountValue * 100
        ) {
            this.invalidate(
                "discountValue",
                "Percentage discount cannot have more than two decimal places."
            );
        }
    }


    // Validate minimum purchase amount.
    if (
        !Number.isSafeInteger(this.minimumPurchaseAmount) ||
        this.minimumPurchaseAmount < 0
    ) {
        this.invalidate(
            "minimumPurchaseAmount",
            "Minimum purchase amount must be a non-negative whole number in paise."
        );
    }


    // Validate maximum discount amount.
    if (
        this.maximumDiscountAmount !== null &&
        (
            !Number.isSafeInteger(this.maximumDiscountAmount) ||
            this.maximumDiscountAmount <= 0
        )
    ) {
        this.invalidate(
            "maximumDiscountAmount",
            "Maximum discount amount must be a positive whole number in paise or null."
        );
    }


    // Validate maximum discount configuration.
    if (
        this.discountType === "FIXED" &&
        this.maximumDiscountAmount !== null
    ) {
        this.invalidate(
            "maximumDiscountAmount",
            "Maximum discount amount is only applicable to percentage coupons."
        );
    }


    // Validate date range.
    if (
        this.startDate instanceof Date &&
        this.endDate instanceof Date &&
        !Number.isNaN(this.startDate.getTime()) &&
        !Number.isNaN(this.endDate.getTime()) &&
        this.endDate <= this.startDate
    ) {
        this.invalidate(
            "endDate",
            "Coupon expiry date must be later than its start date."
        );
    }
});


// Unique coupon code.
couponSchema.index(
    { code: 1 },
    { unique: true }
);


// Index for finding active coupons.
couponSchema.index({
    isActive: 1,
    startDate: 1,
    endDate: 1
});


module.exports = mongoose.model("Coupon", couponSchema);
