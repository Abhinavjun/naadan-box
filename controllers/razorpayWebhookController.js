const mongoose = require("mongoose");

const Order = require("../models/orderModel");

const {
    validateRazorpayWebhookEventService,
    createRazorpayWebhookEventService
} = require("../services/razorpayWebhookService");

const {
    processRazorpaySuccessfulPaymentService
} = require("../services/orderService");

const {
    completeWalletTopUpService
} = require("../services/walletTopUpService");

const WalletTopUp = require("../models/walletTopUpModel");



const ValidationError = require("../utils/validationError");



const handleRazorpayWebhook = async(req,res,next) => {
    let session;
    
    
    try {
        const webhookSignature = req.get("x-razorpay-signature");
        const eventId = req.get("x-razorpay-event-id");
        
        const {
            eventId : validatedEventId ,
            eventType,
            webhookData ,
            
        } = validateRazorpayWebhookEventService(req.body , webhookSignature , eventId);
        
        
        
        session = await mongoose.startSession();
        
        await session.withTransaction(async() => {
            
            
            // create an event record to prevent duplicate  processings
            const webhookEvent = await createRazorpayWebhookEventService(validatedEventId , eventType , session);
            
            if(eventType === "payment.captured") {
                
                const payment = webhookData?.payload?.payment?.entity;
                
                if (!payment || typeof payment.order_id !== "string") {
                    throw new ValidationError({
                        payment: "Invalid captured payment information."
                    });
                }
                
                
                const order = await Order.findOne({razorpayOrderId : payment.order_id}).session(session);
                
                
                const topUp = await WalletTopUp.findOne({razorpayOrderId :payment.order_id}).session(session);
                
                  if (order && topUp) {
                    throw new ValidationError({
                        payment: "Payment refernce is associated with multiple records."
                    });
                    
                }
                
                
                if(order) {
                    
       await processRazorpaySuccessfulPaymentService(order._id , payment , session);
             
                } else if (topUp){
                    
                    await completeWalletTopUpService(topUp._id.toString(), payment , session);
                    
                    
                    
                } else {
                    throw new ValidationError({payment : "No matching order or wallet top-up found for this payment."})
                    
                    
                }
                
  
                
                                  
                
            };
            
            
            webhookEvent.processedAt = new Date();
            await webhookEvent.save({session});
   
            
        });
        
        
        return res.status(200).json({success : true , 
            message : "Webhook processed succesfully."
        });
    
        
    } catch(error) {
        
        if (
    error.code === 11000 &&
    error.keyPattern?.eventId
) {
    return res.status(200).json({
        success: true,
        message: "Webhook event already processed."
    });
}
        
        return next(error);
        
   
    } finally {
        
        if(session) {
            await session.endSession();
            
            
        }
        
        
    }
};


module.exports = {
    handleRazorpayWebhook
};