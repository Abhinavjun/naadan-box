
const mongoose = require("mongoose");

const invoiceCounterSchema = new mongoose.Schema(
    {
        _id: {
            type: String,
            required: true
        },
        sequence: {
            type: Number,
            required: true,
            default: 0,
            min: 0
        }
    },
    {
        versionKey: false
    }
);

const InvoiceCounter = mongoose.model(
    "InvoiceCounter",
    invoiceCounterSchema
);

module.exports = InvoiceCounter;





