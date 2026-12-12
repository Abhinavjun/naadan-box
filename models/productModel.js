
const mongoose = require("mongoose");

// NORMALIZE PRODUCT NAME
const normalizeName = (value) => {
    if (typeof value !== "string") return value;

    return value
        .trim()
        .replace(/\s+/g, " ");
};


// CLOUDINARY IMAGE SUBDOCUMENT SCHEMA
const productImageSchema = new mongoose.Schema(
    {
        url: {
            type: String,
            required: [true, "Image URL is required"],
            trim: true,
            validate: {
                validator: value =>
                    /^https:\/\/res\.cloudinary\.com\/.+/.test(value),
                message: "Please provide a valid Cloudinary image URL"
            }
        },

        publicId: {
            type: String,
            required: [true, "Image public ID is required"],
            trim: true,
            minlength: [1, "Image public ID cannot be empty"]
        }
    },
    {
        _id: false
    }
);





const productSchema = new mongoose.Schema(
    {
        // CATEGORY REFERENCE
        categoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Category",
            required: [true, "Category is required"]
        },

        // PRODUCT NAME
        name: {
            type: String,
            required: [true, "Product name is required"],
            trim: true,
            minlength: [2, "Product name must be at least 2 characters"],
            maxlength: [100, "Product name cannot exceed 100 characters"],
            set: normalizeName
        },

        // NORMALIZED PRODUCT NAME
        nameNormalized: {
            type: String,
            required: [true, "Normalized product name is required"],
            trim: true,
            lowercase: true,
            maxlength: [100, "Normalized product name cannot exceed 100 characters"]
        },

        // PRODUCT SLUG
        slug: {
            type: String,
            required: [true, "Product slug is required"],
            lowercase: true,
            trim: true,
            maxlength: [120, "Slug cannot exceed 120 characters"],
            match: [
                /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
                "Please provide a valid product slug"
            ]
        },

        // PRODUCT DESCRIPTION
        description: {
            type: String,
            required: [true, "Product description is required"],
            trim: true,
            minlength: [10, "Product description must be at least 10 characters"],
            maxlength: [2000, "Product description cannot exceed 2000 characters"]
        },

        // INGREDIENTS
        ingredients: {
            type: String,
            required: [true, "Ingredients are required"],
            trim: true,
            minlength: [2, "Ingredients cannot be empty"],
            maxlength: [2000, "Ingredients cannot exceed 2000 characters"]
        },

        // PREPARATION METHOD
        preparationMethod: {
            type: String,
            required: [true, "Preparation method is required"],
            trim: true,
            minlength: [10, "Preparation method must be at least 10 characters"],
            maxlength: [3000, "Preparation method cannot exceed 3000 characters"]
        },

        // STORAGE INSTRUCTIONS
        storageInstructions: {
            type: String,
            required: [true, "Storage instructions are required"],
            trim: true,
            minlength: [2, "Storage instructions cannot be empty"],
            maxlength: [1000, "Storage instructions cannot exceed 1000 characters"]
        },

        // SHELF LIFE
        shelfLife: {
            type: String,
            required: [true, "Shelf life is required"],
            trim: true,
            match: [
                /^[1-9]\d{0,3}\s+(days|weeks|months)$/,
                "Shelf life must be in a format like 30 days, 2 weeks or 6 months"
            ]
        },

// PRODUCT IMAGES

images: {
    type: [productImageSchema],
    required: [true, "Product images are required"],

    validate: [
        {
            validator: images =>
                images.length >= 3 && images.length <= 6,

            message: "Product must have between 3 and 6 images"
        },

        {
            validator: images => {
                const imageIdentifiers = images.map(
                    image => image.publicId.trim()
                );

                return new Set(imageIdentifiers).size === images.length;
            },

            message: "Duplicate product images are not allowed"
        }
    ]
},



        // PRODUCT STATUS
        isActive: {
            type: Boolean,
            default: true,
            index: true
        },

        // AVERAGE RATING
        averageRating: {
            type: Number,
            default: 0,
            min: [0, "Rating cannot be below 0"],
            max: [5, "Rating cannot exceed 5"],
            validate: {
                validator: Number.isFinite,
                message: "Rating must be a valid number"
            }
        },

        // REVIEW COUNT
        reviewCount: {
            type: Number,
            default: 0,
            min: [0, "Review count cannot be negative"],
            validate: {
                validator: Number.isSafeInteger,
                message: "Review count must be a valid whole number"
            }
        },

        // MINIMUM VARIANT PRICE CACHE
        minPrice: {
            type: Number,
            default: null,
            min: [0, "Minimum price cannot be negative"],
            validate: {
                validator: value =>
                    value === null ||
                    (
                        Number.isFinite(value) &&
                        Number.isInteger(value * 100)
                    ),
                message: "Minimum price must be a valid amount with at most two decimal places"
            }
        },

        // MAXIMUM VARIANT PRICE CACHE
        maxPrice: {
            type: Number,
            default: null,
            min: [0, "Maximum price cannot be negative"],
            validate: {
                validator: value =>
                    value === null ||
                    (
                        Number.isFinite(value) &&
                        Number.isInteger(value * 100)
                    ),
                message: "Maximum price must be a valid amount with at most two decimal places"
            }
        }
    },
    {
        timestamps: true,
        strict: true
    }
);


// GENERATE NORMALIZED PRODUCT NAME
productSchema.pre("validate", function () {

    if (this.name) {
        this.nameNormalized = normalizeName(this.name).toLowerCase();
    }

    // VALIDATE MINIMUM AND MAXIMUM PRICE RELATIONSHIP
    if (
        this.minPrice !== null &&
        this.minPrice !== undefined &&
        this.maxPrice !== null &&
        this.maxPrice !== undefined &&
        this.minPrice > this.maxPrice
    ) {
        this.invalidate(
            "maxPrice",
            "Maximum price cannot be less than minimum price."
        );
    }
});


// PREVENT DUPLICATE PRODUCT NAMES
productSchema.index(
    {
        nameNormalized: 1
    },
    {
        unique: true
    }
);


// PREVENT DUPLICATE SLUGS
productSchema.index(
    {
        slug: 1
    },
    {
        unique: true
    }
);


// CATEGORY-BASED PRODUCT LISTING
productSchema.index({
    categoryId: 1,
    isActive: 1
});


// NEWEST PRODUCT SORTING
productSchema.index({
    createdAt: -1
});


// PRODUCT PRICE FILTERING
productSchema.index({
    minPrice: 1,
    maxPrice: 1,
    isActive: 1
});


module.exports = mongoose.model("Product", productSchema);
