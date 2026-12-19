const mongoose = require("mongoose");

const WalletTopUp = require("../models/walletTopUpModel");
const ValidationError = require("../utils/validationError");
const razorpay = require("../config/razorpay");

const {  verifyRazorpayPaymentSignatureService } = require("./orderService");

const { creditWalletService } = require("./walletService");



const createWalletTopUpService = async(userId , amount) => {
    
    
        if (
        typeof userId !== "string" ||
        !/^[0-9a-fA-F]{24}$/.test(userId) ||
        !mongoose.Types.ObjectId.isValid(userId)
    ) {
        throw new ValidationError({
            user: "Invalid user ID."
        });
    }
    
    
    
    
     if (
        typeof amount !== "string" &&
        typeof amount !== "number"
    ) {
        throw new ValidationError({
            amount: "Invalid top-up amount."
        });
    }

    
    
  const amountString =  String(amount);
  
  
    if (!/^\d+(\.\d{1,2})?$/.test(amountString)) {
        throw new ValidationError({
            amount: "Enter a valid amount with up to two decimal places."
        });
    }
    
    
    const amountInRupees = Number(amountString);
  
    
    
    if(!Number.isFinite(amountInRupees) || amountInRupees < 100 || amountInRupees > 10000) {
        throw new ValidationError({amount :"Top-up amount must be between 100 and 10,000"});
    }
    
    
    
    // convert to paise
    const amountPaise  = Math.round(amountInRupees * 100) ;
    
    
    if(!Number.isSafeInteger(amountPaise)) {
        
        throw new ValidationError({amount : "Invalid top-up amount"});
        
    }
    
    
    const topUp  = await WalletTopUp.create({userId , amountPaise , status : "PENDING"})
    
    return topUp;
    
    
    
    
};




const createWalletTopUpGatewayOrderService = async(userId , topUpId) => {
    
    
     if (
        typeof userId !== "string" ||
        !/^[0-9a-fA-F]{24}$/.test(userId) ||
        !mongoose.Types.ObjectId.isValid(userId)
    ) {
        throw new ValidationError({
            user: "Invalid user ID."
        });
    }
    
    
    
    
        if (
        typeof topUpId !== "string" ||
        !/^[0-9a-fA-F]{24}$/.test(topUpId) ||
        !mongoose.Types.ObjectId.isValid(topUpId)
    ) {
        throw new ValidationError({
            topUp: "Invalid top-up information."
        });
    }

    
    
    const topUp = await WalletTopUp.findOne({_id : topUpId , userId}).select("amountPaise status razorpayOrderId");
    
    if(!topUp) {
        throw new ValidationError({topUp: "Top-up request not found"});
        
    }
    
    
    if(topUp.status !== "PENDING") {
        throw new ValidationError({payment : "This top-up is not eligible for payment."})
    }
    
    
    
    if(!Number.isSafeInteger(topUp.amountPaise) || topUp.amountPaise <=0) {
        throw new ValidationError({amount :"Invalid top-up amount."})
    }
    
    
    
        // Reuse existing Razorpay order if available

    if(topUp.razorpayOrderId) { 
        
        
        
        return { 
            
            topUpId : topUp._id ,
            razorpayOrderId : topUp.razorpayOrderId,
            amount : topUp.amountPaise,
            currency : "INR" ,
            keyId : process.env.RAZORPAY_KEY_ID
            
        };
        
    }
    
    
    
  // create razorpay order
  
  
  const razorpayOrder = await razorpay.orders.create(
    {
        amount : topUp.amountPaise,
        currency :"INR",
        receipt : topUp._id.toString(),
        notes : { naadanBoxWalletTopUpId: topUp._id.toString()}        
    
  });
  
  
  
  if(!razorpayOrder || typeof razorpayOrder.id !== "string" || !razorpayOrder.id.trim()) {
    
    throw new Error("Unable to create Razorpay order");
    
  }
  
  
  
  // save in db
  
  
  const updatedTopUp = await WalletTopUp.findOneAndUpdate(
    { 
        
    _id: topUp._id,
    userId ,
    status :"PENDING",
    razorpayOrderId: null
    
  },

{ $set : { razorpayOrderId : razorpayOrder.id}} ,

{new : true , runValidators : true}
  
  


);



// handle concurrent requests

if(!updatedTopUp) { 
    
    const latestTopUp = await WalletTopUp.findOne(
        {
      _id : topUp._id ,
      userId
         }) .select("amountPaise status razorpayOrderId");
    
         
         if(latestTopUp && latestTopUp.status === "PENDING" && latestTopUp.razorpayOrderId) {
            
            return  {
                
                topUpId: latestTopUp._id,
                razorpayOrderId: latestTopUp.razorpayOrderId,
                amount: latestTopUp.amountPaise,
                currency: "INR",
                keyId: process.env.RAZORPAY_KEY_ID
                
                
                
            }
    
}

throw new ValidationError({payment  : "Unable to prepare your payment. Please try again"});

}




return {
    
      topUpId: updatedTopUp._id,
        razorpayOrderId: updatedTopUp.razorpayOrderId,
        amount: updatedTopUp.amountPaise,
        currency: "INR",
        keyId: process.env.RAZORPAY_KEY_ID
          
};
  
    
};




const verifyWalletTopUpPaymentService = async( data, userId) => {
    
    
    
        if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new ValidationError({
            payment: "Invalid payment verification request."
        });
    }
    
    
    const allowedFields = ["topUpId" , "razorpay_order_id", "razorpay_payment_id" , "razorpay_signature"];
    
    
    const unexpectedFields = Object.keys(data).filter(field => !allowedFields.includes(field));
    
    if(unexpectedFields.length > 0) {
        throw new ValidationError({payment  : "Unexpected fields found in payment request."});
        
    }
    
    const {topUpId , razorpay_order_id , razorpay_payment_id , razorpay_signature} = data;
    
    
    
    
        if (
        typeof userId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(userId) ||
        !mongoose.Types.ObjectId.isValid(userId)
    ) {
        throw new ValidationError({
            user: "Invalid user information."
        });
    }

    
    
    
        if (
        typeof topUpId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(topUpId) ||
        !mongoose.Types.ObjectId.isValid(topUpId)
    ) {
        throw new ValidationError({
            topUp: "Invalid top-up information."
        });
    }
    
    
    
    
    if (
    typeof razorpay_order_id !== "string" ||
    typeof razorpay_payment_id !== "string" ||
    typeof razorpay_signature !== "string" ||
    !razorpay_order_id.trim() ||
    !razorpay_payment_id.trim() ||
    !razorpay_signature.trim()
) {
    throw new ValidationError({
        payment: "Invalid Razorpay payment information."
    });
}




    
    // verify sig
    
    verifyRazorpayPaymentSignatureService(razorpay_order_id, razorpay_payment_id , razorpay_signature);
    
    
    const topUp = await WalletTopUp.findOne(
        {
            _id : topUpId,
            userId , 
            razorpayOrderId : razorpay_order_id
            
            
         }) .select("amountPaise status razorpayPaymentId");
         
         
    if (!topUp) {
        throw new ValidationError({
            topUp: "Matching wallet top-up was not found."
        });
    }
    
    
    
    if(topUp.status === "COMPLETED") {
        
         if (topUp.razorpayPaymentId === razorpay_payment_id) {
            return {
                topUpId: topUp._id,
                paymentStatus: "COMPLETED"
            };
        }
        
        throw new ValidationError({payment  : "This top-up has already been completed"});
         
    };
    
    
      if (topUp.status !== "PENDING") {
        throw new ValidationError({
            payment: "This top-up is not eligible for payment verification."
        });
    }
    
    
// fetch from razorpay



const razorpayPayment = await razorpay.payments.fetch(razorpay_payment_id);


if(!razorpayPayment) {
    
    throw new ValidationError({payment : "Unable to verify payment with Razorpay."})
    
}




  if (
        razorpayPayment.id !== razorpay_payment_id ||
        razorpayPayment.order_id !== razorpay_order_id ||
        razorpayPayment.amount !== topUp.amountPaise ||
        razorpayPayment.currency !== "INR" ||
        razorpayPayment.status !== "captured"
    ) {
        throw new ValidationError({
            payment: "Payment details could not be verified."
        });
    }
    
    
    return { topUpId : topUp._id , 
        razorpayPayment
    };
    
 
    
};









const completeWalletTopUpService = async (
    topUpId,
    razorpayPayment,
    existingSession = null
) => {

    if (
        typeof topUpId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(topUpId) ||
        !mongoose.Types.ObjectId.isValid(topUpId)
    ) {
        throw new ValidationError({
            topUp: "Invalid top-up information."
        });
    }

    if (
        !razorpayPayment ||
        typeof razorpayPayment !== "object" ||
        Array.isArray(razorpayPayment)
    ) {
        throw new ValidationError({
            payment: "Invalid payment information."
        });
    }

    if (
        typeof razorpayPayment.id !== "string" ||
        !razorpayPayment.id.trim() ||
        typeof razorpayPayment.order_id !== "string" ||
        !razorpayPayment.order_id.trim()
    ) {
        throw new ValidationError({
            payment: "Invalid Razorpay payment information."
        });
    }

    // Determine whether this service owns the transaction.
    const ownsSession = !existingSession;

    const session = existingSession || await mongoose.startSession();

    if (
        typeof session.inTransaction !== "function" ||
        (ownsSession && session.inTransaction()) ||
        (!ownsSession && !session.inTransaction())
    ) {
        if (ownsSession) {
            await session.endSession();
        }

        throw new Error("Invalid MongoDB transaction session.");
    }

    let result = null;

    const completeTopUp = async () => {

        const topUp = await WalletTopUp.findById(topUpId).session(session);

        if (!topUp) {
            throw new ValidationError({
                topUp: "Top-up request is not found."
            });
        }

        if (
            razorpayPayment.order_id !== topUp.razorpayOrderId ||
            razorpayPayment.amount !== topUp.amountPaise ||
            razorpayPayment.currency !== "INR" ||
            razorpayPayment.status !== "captured"
        ) {
            throw new ValidationError({
                payment: "Payment details could not be verified."
            });
        }

        if (topUp.status === "COMPLETED") {

            if (topUp.razorpayPaymentId === razorpayPayment.id) {
                result = {
                    topUpId: topUp._id,
                    paymentStatus: "COMPLETED"
                };

                return;
            }

            throw new ValidationError({
                payment: "This top-up has already been completed."
            });
        }

        if (topUp.status !== "PENDING") {
            throw new ValidationError({
                payment: "This top-up is not eligible for completion."
            });
        }

        const updatedTopUp = await WalletTopUp.findOneAndUpdate(
            {
                _id: topUp._id,
                status: "PENDING",
                razorpayOrderId: razorpayPayment.order_id
            },
            {
                $set: {
                    status: "COMPLETED",
                    razorpayPaymentId: razorpayPayment.id,
                    completedAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true,
                session
            }
        );

        if (!updatedTopUp) {
            throw new ValidationError({
                payment: "Unable to complete this top-up."
            });
        }

        // Credit the user's wallet within the same transaction.
        const transaction = await creditWalletService(
            {
                userId: topUp.userId.toString(),
                amountPaise: topUp.amountPaise,
                source: "TOPUP",
                referenceId: topUp._id,
                idempotencyKey: `TOPUP:${topUp._id}`,
                description: "Wallet top-up through Razorpay"
            },
            session
        );

        result = {
            topUpId: updatedTopUp._id,
            paymentStatus: "COMPLETED",
            transaction
        };
    };

    try {

        if (ownsSession) {
            await session.withTransaction(completeTopUp);
        } else {
            await completeTopUp();
        }

        return result;

    } finally {

        // Only end sessions created by this service.
        if (ownsSession) {
            await session.endSession();
        }
    }
};






module.exports = {
    createWalletTopUpService , createWalletTopUpGatewayOrderService , verifyWalletTopUpPaymentService , completeWalletTopUpService
};