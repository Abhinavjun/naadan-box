
const mongoose = require("mongoose");

const MAX_CART_QUANTITY = 10;

const cartSchema = new mongoose.Schema(
    {
        // USER REFERENCE
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "User is required"]
        },

        // PRODUCT VARIANT REFERENCE
        variantId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "ProductVariant",
            required: [true, "Product variant is required"]
        },

        // CART ITEM QUANTITY
        quantity: {
            type: Number,
            required: [true, "Quantity is required"],
            min: [1, "Quantity must be at least 1"],
            max: [
                MAX_CART_QUANTITY,
                `Maximum quantity allowed is ${MAX_CART_QUANTITY}`
            ],
            validate: {
                validator: Number.isSafeInteger,
                message: "Quantity must be a valid whole number"
            }
        }
    },
    {
        timestamps: true,
        strict: true
    }
);


// PREVENT DUPLICATE VARIANTS IN THE SAME USER'S CART
cartSchema.index(
    {
        userId: 1,
        variantId: 1
    },
    {
        unique: true
    }
);


// FETCH A USER'S CART ITEMS
cartSchema.index({
    userId: 1,
    createdAt: -1
});


const Cart = mongoose.model("Cart", cartSchema);

module.exports = Cart;
