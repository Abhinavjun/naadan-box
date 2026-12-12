

const { getcheckoutDataService } = require("../services/checkoutService");
const { placeOrderService , createRazorpayGatewayOrderService , createRazorpayPendingOrderService} = require("../services/orderService");






const loadCheckout = async (req,res,next) => {
    
    try {
        const userId = req.session.userId;
        
      const checkoutData = await getcheckoutDataService(userId);
        
        
        
        return res.render("user/checkout", 
            {pageTitle : "Checkout | Naadan Box", ...checkoutData });
        
    }  catch(error) {
        
        
        return next(error);
    }
};


const placeOrder = async (req,res,next) => {
    
    try {
        const userId = req.session.userId;
        const idempotencyKey = req.get("Idempotency-Key");
        
        const order = await placeOrderService(req.body,userId, idempotencyKey);
        
        
           return res.status(201).json({
            success: true,
            message: "Your order has been placed successfully.",
            orderId: order.orderId,
            redirectUrl:  `/orders/${encodeURIComponent(order.orderId)}/success`
        });
    
    } catch(error) {
        return next(error);
    }
    
    
};




const createRazorpayOrder = async(req,res,next) => {
    try {
        
        const userId = req.session.userId;
        const idempotencyKey = req.get("Idempotency-Key")
        
        //pending order in proj
        const pendingOrder = await createRazorpayPendingOrderService(req.body , userId , idempotencyKey);
        
        
        
        //order in razorpay
        const razorpayOrder = await createRazorpayGatewayOrderService(pendingOrder.orderId, userId);
        
        return res.status(201).json({
            success: true ,
            message : "Razorpay order created successfully.",
            ...razorpayOrder
            
        });
        
        
    } catch(error) {
        
        return next(error);
    }
};


 





module.exports ={ loadCheckout , placeOrder , createRazorpayOrder};