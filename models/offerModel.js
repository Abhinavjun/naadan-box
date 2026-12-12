
const mongoose = require("mongoose");

const offerSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Offer name is required"],
            trim: true,
            minlength: [2, "Offer name must contain at least 2 characters"],
            maxlength: [100, "Offer name cannot exceed 100 characters"]
        },

        offerType: {
            type: String,
            required: [true, "Offer type is required"],
            enum: {
                values: ["PRODUCT", "CATEGORY"],
                message: "Offer type must be PRODUCT or CATEGORY"
            }
        },

        productId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            default: null
        },

        categoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Category",
            default: null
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
            
            type :Number ,
            default :0,
            min :0
            
        },
        
        minimumQuantity :{
            type :Number,
            default :1,
            min:1
        },
        totalUsageLimit :{
            type : Number,
            default : null,
            min:1
        },
        
        usedCount : {
            type : Number ,
            default : 0,
            min: 0
            
        },
        
        reservedCount: {
    type: Number,
    default: 0,
    min: 0
},

        perCustomerUsageLimit : {
            type :Number ,
            default : null,
            min:1
        },
        

        startDate: {
            type: Date,
            required: [true, "Offer start date is required"]
        },

        endDate: {
            type: Date,
            required: [true, "Offer end date is required"]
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


// Validate offer details before saving.
offerSchema.pre("validate", function () {

    // Validate target based on offer type.
    if (this.offerType === "PRODUCT") {

        if (!this.productId) {
            this.invalidate(
                "productId",
                "Product is required for a product offer"
            );
        }

        if (this.categoryId) {
            this.invalidate(
                "categoryId",
                "Category must not be provided for a product offer"
            );
        }
    }

    if (this.offerType === "CATEGORY") {

        if (!this.categoryId) {
            this.invalidate(
                "categoryId",
                "Category is required for a category offer"
            );
        }

        if (this.productId) {
            this.invalidate(
                "productId",
                "Product must not be provided for a category offer"
            );
        }
    }


    // Validate percentage discount.
    if (
        this.discountType === "PERCENTAGE" &&
        this.discountValue > 100
    ) {
        this.invalidate(
            "discountValue",
            "Percentage discount cannot exceed 100%"
        );
    }


   // Validate discount precision based on discount type.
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


    // Validate minimum purchase amount (stored in paise).
    if (
        !Number.isSafeInteger(this.minimumPurchaseAmount) ||
        this.minimumPurchaseAmount < 0
    ) {
        this.invalidate(
            "minimumPurchaseAmount",
            "Minimum purchase amount must be a non-negative whole amount in paise."
        );
    }

    // Validate minimum quantity.
    if (
        !Number.isSafeInteger(this.minimumQuantity) ||
        this.minimumQuantity < 1
    ) {
        this.invalidate(
            "minimumQuantity",
            "Minimum quantity must be a positive whole number."
        );
    }

    // Validate total usage limit.
    if (
        this.totalUsageLimit !== null &&
        (
            !Number.isSafeInteger(this.totalUsageLimit) ||
            this.totalUsageLimit < 1
        )
    ) {
        this.invalidate(
            "totalUsageLimit",
            "Total usage limit must be a positive whole number or null."
        );
    }

    
    // Validate reserved count.
if (
    !Number.isSafeInteger(this.reservedCount) ||
    this.reservedCount < 0
) {
    this.invalidate(
        "reservedCount",
        "Reserved count must be a non-negative whole number."
    );
}

    // Validate used count.
    if (
        !Number.isSafeInteger(this.usedCount) ||
        this.usedCount < 0
    ) {
        this.invalidate(
            "usedCount",
            "Used count must be a non-negative whole number."
        );
    }

    // Validate per-customer usage limit.
    if (
        this.perCustomerUsageLimit !== null &&
        (
            !Number.isSafeInteger(this.perCustomerUsageLimit) ||
            this.perCustomerUsageLimit < 1
        )
    ) {
        this.invalidate(
            "perCustomerUsageLimit",
            "Per-customer usage limit must be a positive whole number or null."
        );
    }

    // Used and reserved count cannot exceed total usage limit.
if (
    Number.isSafeInteger(this.totalUsageLimit) &&
    Number.isSafeInteger(this.usedCount) &&
    Number.isSafeInteger(this.reservedCount) &&
    this.usedCount + this.reservedCount > this.totalUsageLimit
) {
    this.invalidate(
        "reservedCount",
        "Used and reserved count cannot exceed the total usage limit."
    );
}


    // Validate offer date range.
    if (
        this.startDate instanceof Date &&
        this.endDate instanceof Date &&
        !Number.isNaN(this.startDate.getTime()) &&
        !Number.isNaN(this.endDate.getTime()) &&
        this.endDate <= this.startDate
    ) {
        this.invalidate(
            "endDate",
            "End date must be later than start date"
        );
    }
});




// Indexes for finding applicable offers.
offerSchema.index({
    productId: 1,
    isActive: 1,
    startDate: 1,
    endDate: 1
});

offerSchema.index({
    categoryId: 1,
    isActive: 1,
    startDate: 1,
    endDate: 1
});


module.exports = mongoose.model("Offer", offerSchema);
