
const mongoose = require("mongoose");


// NORMALIZE BATCH NUMBER
const normalizeBatchNumber = (value) => {
    if (typeof value !== "string") return value;

    return value
        .trim()
        .replace(/\s+/g, " ");
};


// CHECK WHETHER A DATE IS VALID UTC MIDNIGHT
const isUtcDateOnly = (value) => {

    if (
        !(value instanceof Date) ||
        Number.isNaN(value.getTime())
    ) {
        return false;
    }

    return (
        value.getUTCHours() === 0 &&
        value.getUTCMinutes() === 0 &&
        value.getUTCSeconds() === 0 &&
        value.getUTCMilliseconds() === 0
    );
};


// GET TODAY'S UTC DATE
const getTodayUtcDate = () => {

    const now = new Date();

    return new Date(
        Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth(),
            now.getUTCDate()
        )
    );
};


// CALCULATE EXPIRY DATE SIX CALENDAR MONTHS AFTER MANUFACTURE
const calculateExpectedExpiryDate = (manufacturedAt) => {

    const expiryMonthIndex =
        manufacturedAt.getUTCMonth() + 6;

    const expiryYear =
        manufacturedAt.getUTCFullYear() +
        Math.floor(expiryMonthIndex / 12);

    const expiryMonth = expiryMonthIndex % 12;

    const lastDayOfExpiryMonth = new Date(
        Date.UTC(expiryYear, expiryMonth + 1, 0)
    ).getUTCDate();

    const expiryDay = Math.min(
        manufacturedAt.getUTCDate(),
        lastDayOfExpiryMonth
    );

    return new Date(
        Date.UTC(
            expiryYear,
            expiryMonth,
            expiryDay
        )
    );
};


const inventoryBatchSchema = new mongoose.Schema(
    {
        // PRODUCT VARIANT REFERENCE
        variantId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "ProductVariant",
            required: [true, "Product variant is required"]
        },

        // ORIGINAL BATCH NUMBER
        batchNumber: {
            type: String,
            required: [true, "Batch number is required"],
            trim: true,
            minlength: [1, "Batch number cannot be empty"],
            maxlength: [50, "Batch number cannot exceed 50 characters"],
            set: normalizeBatchNumber
        },

        // NORMALIZED BATCH NUMBER
        batchNumberNormalized: {
            type: String,
            required: [true, "Normalized batch number is required"],
            trim: true,
            lowercase: true,
            maxlength: [50, "Normalized batch number cannot exceed 50 characters"]
        },

        // AVAILABLE QUANTITY
        quantity: {
            type: Number,
            required: [true, "Batch quantity is required"],
            min: [0, "Batch quantity cannot be negative"],
            max: [1000000, "Batch quantity exceeds the allowed limit"],
            default: 0,
            validate: {
                validator: Number.isSafeInteger,
                message: "Batch quantity must be a valid whole number"
            }
        },

        // MANUFACTURING DATE
        manufacturedAt: {
            type: Date,
            required: [true, "Manufacturing date is required"],
            validate: [
                {
                    validator: isUtcDateOnly,
                    message: "Manufacturing date must be stored as a UTC date-only value"
                },
                {
                    validator: value => {
                        if (!isUtcDateOnly(value)) return true;

                        return value <= getTodayUtcDate();
                    },
                    message: "Manufacturing date cannot be in the future"
                }
            ]
        },

        // EXPIRY DATE
        expiryDate: {
            type: Date,
            required: [true, "Expiry date is required"],
            validate: [
                {
                    validator: isUtcDateOnly,
                    message: "Expiry date must be stored as a UTC date-only value"
                },
                {
                    validator: function (value) {

                        if (
                            !this.manufacturedAt ||
                            !isUtcDateOnly(this.manufacturedAt) ||
                            !isUtcDateOnly(value)
                        ) {
                            return true;
                        }

                        const expectedExpiryDate =
                            calculateExpectedExpiryDate(
                                this.manufacturedAt
                            );

                        return (
                            value.getTime() ===
                            expectedExpiryDate.getTime()
                        );
                    },
                    message: "Expiry date must be exactly 6 calendar months after manufacturing date"
                }
            ]
        },

        // STOCK RECEIVED DATE
        receivedAt: {
            type: Date,
            required: [true, "Received date is required"],
            default: Date.now,
            validate: {
                validator: value =>
                    value instanceof Date &&
                    !Number.isNaN(value.getTime()) &&
                    value <= new Date(),
                message: "Received date cannot be in the future"
            }
        },

        // BATCH STATUS
        isActive: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true,
        strict: true,
        optimisticConcurrency: true
    }
);


// GENERATE NORMALIZED BATCH NUMBER
inventoryBatchSchema.pre("validate", function () {

    if (this.batchNumber) {
        this.batchNumberNormalized =
            normalizeBatchNumber(this.batchNumber).toLowerCase();
    }
});


// PREVENT DUPLICATE BATCH NUMBERS FOR THE SAME VARIANT
inventoryBatchSchema.index(
    {
        variantId: 1,
        batchNumberNormalized: 1
    },
    {
        unique: true
    }
);


// SUPPORT FEFO INVENTORY QUERIES
inventoryBatchSchema.index({
    variantId: 1,
    isActive: 1,
    expiryDate: 1
});


const InventoryBatch = mongoose.model(
    "InventoryBatch",
    inventoryBatchSchema
);

module.exports = InventoryBatch;
