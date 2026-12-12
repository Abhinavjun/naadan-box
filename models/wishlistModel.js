
const mongoose = require("mongoose");

const wishlistSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        productId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true
        }
    },
    {
        timestamps: true,
        strict: true
    }
);

// A user can wishlist a product only once.
wishlistSchema.index(
    { userId: 1, productId: 1 },
    { unique: true }
);

// Fetch a user's wishlist efficiently.
wishlistSchema.index({ userId: 1, createdAt: -1 });

const Wishlist = mongoose.model("Wishlist", wishlistSchema);

module.exports = Wishlist;
    