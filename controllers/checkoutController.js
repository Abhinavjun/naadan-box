

const { getcheckoutDataService ,applyCheckoutCouponService , removeCheckoutCouponService} = require("../services/checkoutService");
const { placeOrderService , createRazorpayGatewayOrderService , createRazorpayPendingOrderService} = require("../services/orderService");
const ValidationError = require("../utils/validationError");





const loadCheckout = async (req, res, next) => {

    try {

        const userId = req.session.userId;

        let checkoutData = await getcheckoutDataService(userId);

        const appliedCouponCode = req.session.appliedCouponCode;

        if (appliedCouponCode) {

            try {

                const appliedCouponData = await applyCheckoutCouponService(  appliedCouponCode, userId);

                checkoutData = {  ...checkoutData, ...appliedCouponData };

            } catch (error) {

                if (!(error instanceof ValidationError)) {
                    throw error;
                }

                delete req.session.appliedCouponCode;

                // Show the checkout page without the coupon.
                checkoutData.couponMessage =
                    "Your previously applied coupon is no longer valid.";
            }
        }

        return res.render("user/checkout", {
            pageTitle: "Checkout | Naadan Box",
            ...checkoutData
        });

    } catch (error) {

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




const retryRazorpayPayment = async (req, res, next) => {

    try {

        const userId = req.session.userId;
        const { orderId } = req.body;

        const razorpayOrder = await createRazorpayGatewayOrderService(
            orderId,
            userId
        );

        return res.status(200).json({
            success: true,
            message: "Payment session prepared successfully.",
            ...razorpayOrder
        });

    } catch (error) {

        return next(error);
    }
};

 
const applyCoupon = async(req,res,next) => {
    
    try {
        const userId = req.session.userId;
        const {couponCode} = req.body;
        
        const checkoutData = await applyCheckoutCouponService(couponCode , userId);
        
        
         req.session.appliedCouponCode = checkoutData.couponCode;


          return res.status(200).json({
            success: true,
            message: "Coupon applied successfully.",
            checkoutData
        });
          
    } catch(error) {
        
        return next(error);
    }
    
    
};




const removeCoupon = async (req, res, next) => {

    try {

        const userId = req.session.userId;

        const checkoutData = await removeCheckoutCouponService(userId);
        
        delete req.session.appliedCouponCode;

        return res.status(200).json({
            success: true,
            message: "Coupon removed successfully.",
            checkoutData
        });

    } catch (error) {

        return next(error);
    }
};






module.exports ={ loadCheckout , placeOrder , createRazorpayOrder , applyCoupon, removeCoupon , retryRazorpayPayment};