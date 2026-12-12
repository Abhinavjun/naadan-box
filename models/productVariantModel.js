
const mongoose = require("mongoose");

// FORMAT VARIANT NAME
const formatVariantName = (value) => {
    if (typeof value !== "string") return value;

    return value
        .trim()
        .replace(/\s+/g, " ");
};


// NORMALIZE VARIANT NAME
const normalizeVariantName = (value) => {
    if (typeof value !== "string") return value;

    return formatVariantName(value)
        .toLowerCase()
        .replace(/(\d)\s+(g|kg|ml|l)\b/g, "$1$2");
};


const productVariantSchema = new mongoose.Schema(
    {
        // PRODUCT REFERENCE
        productId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: [true, "Product is required"]
        },

        // VARIANT NAME
        variantName: {
            type: String,
            required: [true, "Variant name is required"],
            trim: true,
            minlength: [1, "Variant name cannot be empty"],
            maxlength: [30, "Variant name cannot exceed 30 characters"],
            set: formatVariantName
        },

        // NORMALIZED VARIANT NAME
        variantNameNormalized: {
            type: String,
            required: [true, "Normalized variant name is required"],
            trim: true,
            lowercase: true,
            maxlength: [30, "Normalized variant name cannot exceed 30 characters"]
        },

        // VARIANT PRICE
        price: {
            type: Number,
            required: [true, "Price is required"],
            min: [0.01, "Price must be greater than 0"],
            max: [99999999, "Price cannot exceed ₹99,999,999"],
            validate: [
                {
                    validator: Number.isFinite,
                    message: "Price must be a valid finite number"
                },
                {
                    validator: value =>
                        Number.isInteger(value * 100),
                    message: "Price cannot have more than two decimal places"
                }
            ]
        },
        
 minimumSellingPrice: {
    type: Number,
    required: true,
    min: [0.01, "Minimum selling price must be greater than zero"],
    validate: [
        {
            validator: Number.isFinite,
            message: "Minimum selling price must be a valid number"
        },
        {
            validator: value => Number.isInteger(value * 100),
            message: "Minimum selling price cannot have more than two decimal places"
        }
    ]
},

        // VARIANT STATUS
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


// GENERATE NORMALIZED VARIANT NAME
productVariantSchema.pre("validate", function () {

    if (this.variantName) {
        this.variantNameNormalized = normalizeVariantName(
            this.variantName
        );
    }

    // Minimum selling price must not exceed variant price.
    if (
        Number.isFinite(this.price) &&
        Number.isFinite(this.minimumSellingPrice) &&
        this.minimumSellingPrice > this.price
    ) {
        this.invalidate(
            "minimumSellingPrice",
            "Minimum selling price cannot exceed the variant price."
        );
    }

});


// PREVENT DUPLICATE VARIANTS FOR THE SAME PRODUCT
productVariantSchema.index(
    {
        productId: 1,
        variantNameNormalized: 1
    },
    {
        unique: true
    }
);


// FETCH ACTIVE AND INACTIVE VARIANTS BY PRODUCT
productVariantSchema.index({
    productId: 1,
    isActive: 1
});





module.exports = mongoose.model(
    "ProductVariant",
    productVariantSchema
);
