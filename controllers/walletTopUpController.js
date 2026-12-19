
const {createWalletTopUpService   , 
     createWalletTopUpGatewayOrderService,
     verifyWalletTopUpPaymentService,
    completeWalletTopUpService} = require("../services/walletTopUpService");


const createTopUp = async (req, res, next) => {

    try {

        const userId = req.session.userId;

        const { amount } = req.body;

        const topUp = await createWalletTopUpService(userId, amount);

        return res.status(201).json({
            success: true,
            message: "Wallet top-up request created successfully.",
            topUpId: topUp._id,
            amountPaise: topUp.amountPaise,
            status: topUp.status
        });

    } catch (error) {

        return next(error);

    }
};





const createTopUpGatewayOrder = async (req, res, next) => {

    try {

        const userId = req.session.userId;

        const { topUpId } = req.params;

        const razorpayOrder = await createWalletTopUpGatewayOrderService(
            userId,
            topUpId
        );

        return res.status(200).json({
            success: true,
            message: "Wallet payment order created successfully.",
            topUpId: razorpayOrder.topUpId,
            razorpayOrderId: razorpayOrder.razorpayOrderId,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            keyId: razorpayOrder.keyId
        });

    } catch (error) {

        return next(error);

    }
};





const verifyTopUpPayment = async (req, res, next) => {

    try {

        const userId = req.session.userId;

        const { topUpId } = req.params;

        const paymentData = req.body;

        const verificationResult = await verifyWalletTopUpPaymentService(
            {
                ...paymentData,
                topUpId
            },
            userId
        );

        const completionResult = await completeWalletTopUpService(
            verificationResult.topUpId.toString(),
            verificationResult.razorpayPayment
        );

        return res.status(200).json({
            success: true,
            message: "Wallet top-up completed successfully.",
            topUpId: completionResult.topUpId,
            paymentStatus: completionResult.paymentStatus
        });

    } catch (error) {

        return next(error);

    }
};




module.exports = {
    createTopUp , createTopUpGatewayOrder , verifyTopUpPayment
};
