
const {
    getMyOrdersService,
    getOrderSuccessService,
    getOrderDetailsService,
    cancelOrderItemsService,
    verifyRazorpayPaymentService,
    createRazorpayPendingOrderService,
    createRazorpayGatewayOrderService, 
    getOrderFailureService
} = require("../services/orderService");


const { getInvoiceService } = require("../services/invoiceService");

const {  generateInvoicePdfService } = require("../services/invoicePdfService");


const loadMyOrders = async (req,res,next) => {
    try {
        const userId = req.session.userId;
        const {page = 1 , limit =10} = req.query;
        const ordersData = await getMyOrdersService(userId, page , limit) ;
        
        
        return res.render("user/Orders", {pageTitle : "My Orders | Naadan Box",...ordersData})
    
    
    
    }catch (error) {
        
        return next(error);
    }
}




const loadOrderSuccess = async(req,res,next) => {
    
    try {
        const userId = req.session.userId;
        
        const {orderId} = req.params;
        
        
        const orderData = await getOrderSuccessService(orderId,userId);
        
        
        return res.render("user/orderSuccess", 
            {pageTitle : "Order Placed Successfully | Naadan Box",...orderData});
            
       
    } catch (error) {
        return next(error);
    }
    
    
};




const loadOrderFailure = async (req, res, next) => {

    try {

        const userId = req.session.userId;
        const { orderId } = req.params;

        const orderData = await getOrderFailureService( orderId,  userId );

        return res.render("user/paymentFailure", {
            pageTitle: "Payment Failed | Naadan Box",
            ...orderData
        });

    } catch (error) {

        return next(error);
    }
};



const loadOrderDetails = async (req,res,next) => {
    try {
        
        const userId = req.session.userId;
        const {orderId} = req.params;
        
        const orderData = await getOrderDetailsService(orderId, userId);
        
        return res.render("user/orderDetails", {pageTitle :"Order Details | Naadan Box", ...orderData})
        
        
    } catch (error) {
        
        return next (error);
        
    }
};




const downloadInvoice = async(req,res,next) => {
    
    try {
        
        const userId = req.session.userId;
        const {orderId} = req.params;
        
        
        const invoice  = await getInvoiceService(orderId , userId);
        
        const pdfBuffer = await generateInvoicePdfService(invoice);
        
          return res
            .status(200)
            .set({
                "Content-Type": "application/pdf",
                "Content-Disposition": `attachment; filename="${invoice.invoiceNumber}.pdf"`,
                "Content-Length": pdfBuffer.length
            })
            .send(pdfBuffer);
            
            
            
        
    } catch(error) {
        
        return next(error);
        
    }
    
    
};




const cancelOrder = async(req,res,next) => {
    try {
        
        const userId = req.session.userId;
        
        const {orderId, itemId} = req.params;
        
        const cancellationReason = req.body?.cancellationReason ?? null;
        
        
        const cancellationData = await cancelOrderItemsService(orderId, userId, itemId  || null , cancellationReason);
        
        
         return res.status(200).json({
            success: true,
            message: "Order cancelled successfully.",
            ...cancellationData
        });

        
    } catch(error) {
        return next(error);
    } 
}



const createRazorpayOrder = async (req, res, next) => {
    try {
        const userId = req.session.userId;

        const orderData = req.body;

        const idempotencyKey = req.get("Idempotency-Key");

        const pendingOrder = await createRazorpayPendingOrderService(
            orderData,
            userId,
            idempotencyKey
        );

        // Create or reuse the Razorpay gateway order.
        const razorpayOrder = await createRazorpayGatewayOrderService(
            pendingOrder.orderId,
            userId
        );

        return res.status(201).json({
            success: true,
            message: "Payment order created successfully.",
            orderId: razorpayOrder.orderId,
            razorpayOrderId: razorpayOrder.razorpayOrderId,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            keyId: razorpayOrder.keyId,
            paymentExpiresAt: razorpayOrder.paymentExpiresAt
        });

    } catch (error) {
        return next(error);
    }
};





const verifyRazorpayPayment = async(req,res,next) => {
    
    try {
        const userId = req.session.userId;
        const paymentData = req.body;
        
        const paymentResult =  await verifyRazorpayPaymentService(paymentData , userId);
        
        
        return res.status(200).json({
            
            success : true ,
            message : "Payment completed successfully",
            orderId : paymentResult.orderId,
            paymentStatus : paymentResult.paymentStatus,
            redirectUrl : `/orders/${encodeURIComponent(paymentResult.orderId)}/success`
            
            
        });
      
        
    } catch(error) {
        
        return next(error);
        
    }
};




 
module.exports = {loadMyOrders , loadOrderSuccess,loadOrderFailure,loadOrderDetails, downloadInvoice ,cancelOrder, verifyRazorpayPayment , createRazorpayOrder};






