const couponService = require("../services/couponService");



const createCoupon = async(req,res,next) => {
    
    
    try {
        
        const couponData = req.body;
        const coupon = await couponService.createCouponService(couponData);
        
        return res.status(201).json({
            success: true,
            message: "Coupon created successfully",
            data: coupon
        });
        
           
    } catch(error) {
        
        return next(error);
    }
    
};


const getCoupons = async(req,res,next) => {
    
    try  {
        
        const result = await couponService.getCouponService(req.query);
        
        
         return res.status(200).json({
            success: true,
            message: "Coupons fetched successfully",
            data: result
        });
   
    } catch(error) {
        return next(error)
    }
    
};



const getCouponById = async(req,res,next) => {
    
    try {
        
        const couponId = req.params.couponId;
        const coupon = await couponService.getCouponByIdService(couponId);
        
        
                return res.status(200).json({
            success: true,
            message: "Coupon fetched successfully",
            data: coupon
        });
        
        
    } catch (error) {
        return next(error)
    }
    
};



const updateCoupon = async (req, res, next) => {

    try {

        const couponId = req.params.couponId;

        const updateData = req.body;

        const coupon = await couponService.updateCouponService(
            couponId,
            updateData
        );

        return res.status(200).json({
            success: true,
            message: "Coupon updated successfully",
            data: coupon
        });

    } catch (error) {

        return next(error);

    }

};




const deactivateCoupon = async (req, res, next) => {

    try {

        const couponId = req.params.couponId;

        const coupon = await couponService.deactivateCouponService(couponId);

        return res.status(200).json({
            success: true,
            message: "Coupon deactivated successfully",
            data: coupon
        });

    } catch (error) {

        return next(error);

    }

};



module.exports = {createCoupon , getCoupons , getCouponById , updateCoupon , deactivateCoupon};