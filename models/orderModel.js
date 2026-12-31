
const mongoose = require("mongoose");





const orderStatusHistorySchema = new mongoose.Schema(
    {
        status: {
            type: String,
            enum: [
                "Pending Payment",
                "Placed",
                "Processing",
                "Shipped",
                "Out for Delivery",
                "Delivered",
                "Cancelled"
            ],
            required: true
        },
        updatedAt: {
            type: Date,
            required: true,
            default: Date.now
        }
    },
    {
        _id: false
    }
);


const orderSchema = new mongoose.Schema(
    {
        orderId: {
            type: String,
            required: [true, "Order ID is required"],
            unique: true,
            trim: true,
            immutable: true
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "User is required"],
            immutable: true
        },

        idempotencyKey: {
    type: String,
    required: true,
    trim: true,
    immutable: true
},



requestFingerprint: {
    type: String,
    required: true,
    trim: true,
    immutable: true,
    match: /^[a-f0-9]{64}$/
},
        // DELIVERY ADDRESS SNAPSHOT
        address: {
            fullName: {
                type: String,
                required: true,
                trim: true
            },
            phone: {
                type: String,
                required: true,
                match: /^\d{10}$/
            },
            addressLine: {
                type: String,
                required: true,
                trim: true
            },
            city: {
                type: String,
                required: true,
                trim: true
            },
            state: {
                type: String,
                required: true,
                trim: true
            },
            pincode: {
                type: String,
                required: true,
                match: /^\d{6}$/
            },
            landmark: {
                type: String,
                trim: true,
                default: null
            },
            addressType: {
                type: String,
                enum: ["Home", "Work", "Other"],
                required: true
            }
        },

        // ORDER AMOUNT DETAILS
        subtotal: {
            type: Number,
            required: true,
            min: 0
        },
        productDiscount: {
            type: Number,
            required: true,
            min: 0,
            default: 0
        },
        couponDiscount: {
            type: Number,
            required: true,
            min: 0,
            default: 0
        },
        
        couponId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Coupon",
    default: null,
    immutable: true
},

couponCode: {
    type: String,
    trim: true,
    uppercase: true,
    default: null,
    immutable: true
},


        
        totalDiscount: {
            type: Number,
            required: true,
            min: 0,
            default: 0
        },
        shippingCharge: {
            type: Number,
            required: true,
            min: 0
        },
        finalAmount: {
            type: Number,
            required: true,
            min: 0
        },

        // PAYMENT DETAILS
        paymentMethod: {
            type: String,
            enum: ["COD","Razorpay","WALLET"],
            required: true
        },
        paymentStatus: {
            type: String,
            enum: ["Pending", "Paid", "Failed", "Refunded"],
            default: "Pending",
            required: true
        },
        
        
        razorpayOrderId: {
    type: String,
    default: null,
    trim: true
},

razorpayPaymentId: {
    type: String,
    default: null,
    trim: true
},

paymentCompletedAt: {
    type: Date,
    default: null
},


paymentExpiresAt: {
    type: Date,
    default: null
},


invoiceNumber: {
    type: String,
    unique: true,
    sparse: true,
    immutable: true,
    default: undefined
},

invoiceIssuedAt: {
    type: Date,
    default: null,
    immutable: true
},

        // ORDER STATUS
        orderStatus: {
            type: String,
            enum: [
                "Pending Payment",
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
        
        statusHistory: {
    type: [orderStatusHistorySchema],
    default: []
},
        
        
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
    default: "Not Requested"
},

        // EXPECTED DELIVERY
        expectedDelivery: {
            earliestDelivery: {
                type: String,
                required: true,
                match: /^\d{4}-\d{2}-\d{2}$/
            },
            latestDelivery: {
                type: String,
                required: true,
                match: /^\d{4}-\d{2}-\d{2}$/
            }
        }
    },
    {
        timestamps: true,
        strict: true
    }
);


// FETCH USER ORDERS
orderSchema.index({
    userId: 1,
    createdAt: -1
});


// FETCH ORDERS BY STATUS
orderSchema.index({
    orderStatus: 1,
    createdAt: -1
});

orderSchema.index(
    { userId: 1, idempotencyKey: 1 },
    {
        unique: true,
        partialFilterExpression: {
            idempotencyKey: { $type: "string" }
        }
    }
);



// Prevent duplicate Razorpay order IDs.
orderSchema.index(
    { razorpayOrderId: 1 },
    {
        unique: true,
        partialFilterExpression: {
            razorpayOrderId: { $type: "string" }
        }
    }
);

// Prevent duplicate Razorpay payment IDs.
orderSchema.index(
    { razorpayPaymentId: 1 },
    {
        unique: true,
        partialFilterExpression: {
            razorpayPaymentId: { $type: "string" }
        }
    }
);

module.exports = mongoose.model("Order", orderSchema);
