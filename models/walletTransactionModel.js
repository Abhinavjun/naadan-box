
const mongoose = require("mongoose");

const walletTransactionSchema = new mongoose.Schema(
  {
    walletId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Wallet",
      required: true
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    type: {
      type: String,
      enum: ["CREDIT", "DEBIT"],
      required: true
    },

    source: {
      type: String,
      enum: [
        "TOPUP",
        "ORDER_PAYMENT",
        "CANCELLATION_REFUND",
        "RETURN_REFUND",
        "REFERRAL_REWARD"
      ],
      required: true
    },

    amountPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: "Transaction amount must be a safe integer"
      }
    },

    balanceAfterPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: "Balance must be a safe integer"
      }
    },

    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },

    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    }
  },
  {
    timestamps: true
  }
);

walletTransactionSchema.index({ walletId: 1, createdAt: -1 });

module.exports = mongoose.model(
  "WalletTransaction",
  walletTransactionSchema
);
