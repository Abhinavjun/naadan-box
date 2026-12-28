const mongoose = require("mongoose");

const stockAllocationSchema = new mongoose.Schema(
    {
        // INVENTORY BATCH REFERENCE
        batchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "InventoryBatch",
            required: true
        },

        // BATCH NUMBER SNAPSHOT
        batchNumber: {
            type: String,
            required: true,
            trim: true
        },

        // ALLOCATED QUANTITY
        allocatedQuantity: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isSafeInteger,
                message: "Allocated quantity must be a valid whole number"
            }
        },

        // BATCH EXPIRY DATE
        expiryDate: {
            type: String,
            required: true,
            match: /^\d{4}-\d{2}-\d{2}$/
        }
    },
    {
        _id: false
    }
);



const orderItemSchema = new mongoose.Schema(
    {
        // ORDER REFERENCE
        orderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Order",
            required: true,
            immutable: true
        },

        // PRODUCT REFERENCE
        productId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Product",
            required: true,
            immutable: true
        },

        // PRODUCT VARIANT REFERENCE
        variantId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "ProductVariant",
            required: true,
            immutable: true
        },

        // PRODUCT NAME SNAPSHOT
        productName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100,
            immutable: true
        },

        // VARIANT NAME SNAPSHOT
        variantName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 30,
            immutable: true
        },

        // PRODUCT PRICE SNAPSHOT
        price: {
            type: Number,
            required: true,
            min: 0.01,
            max: 99999999,
            validate: {
                validator: Number.isFinite,
                message: "Price must be a valid finite number"
            },
            immutable: true
        },
        
        cartItemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref : "Cart",
    required: true,
    immutable: true
},
        
        
        
        // ORIGINAL PRICE SNAPSHOT (IN RUPEES)
originalPrice: {
    type: Number,
    required: true,
    min: 0.01,
    max: 99999999,
    validate: {
        validator: Number.isFinite,
        message: "Original price must be a valid finite number"
    },
    immutable: true
},

// OFFER REFERENCE
appliedOfferId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Offer",
    default: null,
    immutable: true
},

// OFFER TYPE SNAPSHOT
appliedOfferType: {
    type: String,
    enum: ["PRODUCT", "CATEGORY", null],
    default: null,
    immutable: true
},

// OFFER DISCOUNT PER UNIT (IN RUPEES)
offerDiscount: {
    type: Number,
    required: true,
    min: 0,
    default: 0,
    validate: {
        validator: Number.isFinite,
        message: "Offer discount must be a valid finite number"
    },
    immutable: true
},
        


// COUPON DISCOUNT PER orderItems (IN RUPEES)
couponDiscount: {
    type: Number,
    required: true,
    min: 0,
    default: 0,
    validate: {
        validator: Number.isFinite,
        message: "Coupon discount must be a valid finite number"
    },
    immutable: true
},


        
        // ORDERED QUANTITY
        quantity: {
            type: Number,
            required: true,
            min: 1,
            max: 10,
            validate: {
                validator: Number.isSafeInteger,
                message: "Quantity must be a valid whole number"
            },
            immutable: true
        },

        // ITEM TOTAL
        itemTotal: {
            type: Number,
            required: true,
            min: 0.01,
            validate: {
                validator: Number.isFinite,
                message: "Item total must be a valid finite number"
            },
            immutable: true
        },

        // STOCK ALLOCATIONS
        stockAllocations: {
            type: [stockAllocationSchema],
            required: true,
            validate: {
                validator: value => Array.isArray(value) && value.length > 0,
                message: "Stock allocations are required"
            },
            immutable: true
        },

        // ITEM STATUS
        itemStatus: {
            type: String,
            enum: [
                "Placed",
                "Processing",
                "Shipped",
                "Out for Delivery",
                "Delivered",
                "Cancelled"
            ],
            default: "Placed",
            required: true
        },

        // CANCELLATION REASON
        cancellationReason: {
            type: String,
            trim: true,
            maxlength: 500,
            default: null
        },

        // RETURN STATUS
        returnStatus: {
            type: String,
            enum: [
                "Not Requested",
                "Requested",
                "Approved",
                "Rejected",
                "Pickup Scheduled",
                "Returned",
                "Refunded"
            ],
            default: "Not Requested",
            required: true
        },

        // RETURN REASON
        returnReason: {
            type: String,
            trim: true,
            maxlength: 500,
            default: null
        }
    },
    {
        timestamps: true,
        strict: true
    }
);


// FETCH ITEMS FOR AN ORDER
orderItemSchema.index({
    orderId: 1
});


// FETCH PRODUCT ORDER HISTORY
orderItemSchema.index({
    productId: 1,
    createdAt: -1
});


module.exports = mongoose.model("OrderItem", orderItemSchema);







