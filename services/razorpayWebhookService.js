const crypto = require("crypto");
const ValidationError = require("../utils/validationError");

const RazorpayWebhookEvent = require("../models/razorpayWebhookEventModel");


const verifyRazorpayWebhookSignatureService = (rawBody, webhookSignature) => {
    
    if(!Buffer.isBuffer(rawBody)) {
        throw new ValidationError({payment : "Invalid webhook request body."});
    }
    
    
    
     if (
        typeof webhookSignature !== "string" ||
        !/^[a-fA-F0-9]{64}$/.test(webhookSignature)
    ) {
        throw new ValidationError({
            payment: "Invalid webhook signature."
        });
    }
    
    
    
    
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if(!webhookSecret) {
        throw new Error("Razorpay webhook secret is missing");
    }
    
    
    const expectedSignature = crypto.createHmac("sha256",webhookSecret).update(rawBody).digest("hex");  
    
    const expectedBuffer = Buffer.from(expectedSignature,"hex");
    const receivedBuffer = Buffer.from(webhookSignature, "hex");
    
    
    const isSignatureValid = expectedBuffer.length === receivedBuffer.length && 
    crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
    
    
     if (!isSignatureValid) {
        throw new ValidationError({
            payment: "Webhook signature verification failed."
        });
    }
    
    return true ;
    
};



const validateRazorpayWebhookEventService = (rawBody , webhookSignature , eventId) => {
    
    verifyRazorpayWebhookSignatureService(rawBody , webhookSignature);
    
     if (
        typeof eventId !== "string" ||
        !eventId.trim() ||
        eventId.length > 255
    ) {
        throw new ValidationError({
            payment: "Invalid webhook event ID."
        });
    }

    
    let webhookData;
    
    
    try {
        
        webhookData = JSON.parse(rawBody.toString("utf8"));
    }
    
    catch(error) {
        
        throw new ValidationError({payment : "Invalid webhook payload."});
    }
    
    
     if (
        !webhookData ||
        typeof webhookData !== "object" ||
        Array.isArray(webhookData) ||
        typeof webhookData.event !== "string" ||
        !webhookData.event.trim()
    ) {
        throw new ValidationError({
            payment: "Invalid webhook event information."
        });
    }
    
    
    
   return { eventId : eventId.trim() , eventType : webhookData.event , webhookData}; 
     
    
}



const createRazorpayWebhookEventService = async (
    eventId,
    eventType,
    session
) => {

    const [webhookEvent] = await RazorpayWebhookEvent.create(
        [
            {
                eventId,
                eventType
            }
        ],
        { session }
    );

    return webhookEvent;
};







module.exports = {
    verifyRazorpayWebhookSignatureService , validateRazorpayWebhookEventService , createRazorpayWebhookEventService
};









