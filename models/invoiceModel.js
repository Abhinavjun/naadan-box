
const mongoose = require("mongoose");

const invoiceItemSchema = new mongoose.Schema(
    {
        productName: {
            type: String,
            required: true,
            immutable: true
        },
        variantName: {
            type: String,
            required: true,
            immutable: true
        },
        originalPrice: {
            type: Number,
            required: true,
            min: 0,
            immutable: true
        },
        price: {
            type: Number,
            required: true,
            min: 0,
            immutable: true
        },
        offerDiscount: {
            type: Number,
            required: true,
            min: 0,
            immutable: true
        },
        couponDiscount: {
            type: Number,
            required: true,
            min: 0,
            immutable: true
        },
        quantity: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isSafeInteger,
                message: "Quantity must be a valid integer"
            },
            immutable: true
        },
        itemTotal: {
            type: Number,
            required: true,
            min: 0,
            immutable: true
        }
    },
    { _id: false }
);

const invoiceSchema = new mongoose.Schema(
    {
        orderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Order",
            required: true,
            unique: true,
            immutable: true
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            immutable: true
        },

        invoiceNumber: {
            type: String,
            required: true,
            unique: true,
            immutable: true
        },

        invoiceIssuedAt: {
            type: Date,
            required: true,
            immutable: true
        },

        seller: {
            name: {
                type: String,
                required: true,
                immutable: true
            },
            location: {
                type: String,
                required: true,
                immutable: true
            },
            email: {
                type: String,
                required: true,
                immutable: true
            }
        },

        customer: {
            fullName: {
                type: String,
                required: true,
                immutable: true
            },
            phone: {
                type: String,
                required: true,
                immutable: true
            },
            addressLine: {
                type: String,
                required: true,
                immutable: true
            },
            city: {
                type: String,
                required: true,
                immutable: true
            },
            state: {
                type: String,
                required: true,
                immutable: true
            },
            pincode: {
                type: String,
                required: true,
                immutable: true
            },
            landmark: {
                type: String,
                default: "",
                immutable: true
            }
        },

        items: {
            type: [invoiceItemSchema],
            required: true,
            immutable: true
        },

        amounts: {
            subtotal: {
                type: Number,
                required: true,
                min: 0,
                immutable: true
            },
            productDiscount: {
                type: Number,
                required: true,
                min: 0,
                immutable: true
            },
            couponDiscount: {
                type: Number,
                required: true,
                min: 0,
                immutable: true
            },
            totalDiscount: {
                type: Number,
                required: true,
                min: 0,
                immutable: true
            },
            shippingCharge: {
                type: Number,
                required: true,
                min: 0,
                immutable: true
            },
            finalAmount: {
                type: Number,
                required: true,
                min: 0,
                immutable: true
            }
        },

        payment: {
            method: {
                type: String,
                enum: ["COD", "Razorpay", "WALLET"],
                required: true,
                immutable: true
            },
            status: {
                type: String,
                enum: ["Pending", "Paid"],
                required: true,
               
            },
            paymentReference: {
                type: String,
                default: null,
                immutable: true
            },
            paymentCompletedAt: {
                type: Date,
                default: null,
            }
        },

        currency: {
            type: String,
            default: "INR",
            immutable: true
        }
    },
    {
        timestamps: true,
        strict: true
    }
);



invoiceSchema.index({ userId: 1, invoiceIssuedAt: -1 });

const Invoice = mongoose.model("Invoice", invoiceSchema);

module.exports = Invoice;
