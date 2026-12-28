const {   validateCartForCheckoutService} = require("./cartService");

const { getUserAddresses } = require("./addressService");

const { getOrCreateWalletService } = require("./walletService");
const { getAvailableCouponsService , allocateCouponDiscountService, applyCouponService} = require("./couponService");

const ValidationError = require("../utils/validationError");




const calculateExpectedDeliveryDate = () => {
    
    
    const today = new Date();
    
    const todayDate = new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(), today.getUTCDate()));
    
    const earliestDelivery = new Date(todayDate);
    
    earliestDelivery.setUTCDate(earliestDelivery.getUTCDate()+2);
    
    
    const latestDelivery = new Date(todayDate);
    latestDelivery.setUTCDate(latestDelivery.getUTCDate() + 3);
    
    const formatDate = (date) => {
        return date.toISOString().split("T")[0];
    }
     
    
    return {
        earliestDelivery : formatDate(earliestDelivery),
        latestDelivery : formatDate(latestDelivery)
        
    }
    

}


const calculateCheckoutTotalsService = (cartItems, couponDiscountInPaise = 0) => {

    if (
        !Number.isSafeInteger(couponDiscountInPaise) ||
        couponDiscountInPaise < 0
    ) {
        throw new ValidationError({
            coupon: "Invalid coupon discount amount."
        });
    }

    if (!Array.isArray(cartItems) || cartItems.length === 0) {
        throw new ValidationError({
            cart: "Your cart is empty. Add products before checkout."
        });
    }

    let subtotalInPaise = 0;
    let productDiscountInPaise = 0;
    let allocatedCouponDiscountInPaise = 0;

    const updatedCartItems = cartItems.map((item) => {

        if (
            !item ||
            typeof item !== "object" ||
            !item.variantId ||
            typeof item.variantId !== "object" ||
            Array.isArray(item.variantId)
        ) {
            throw new ValidationError({
                cart: "Invalid product information found in your cart."
            });
        }

        const originalPricePaise = item.originalPricePaise;
        const discountAmountPaise = item.discountAmountPaise;
        const finalPricePaise = item.finalPricePaise;

        if (
            !Number.isSafeInteger(item.quantity) ||
            item.quantity <= 0
        ) {
            throw new ValidationError({
                quantity: "Invalid product quantity found in your cart."
            });
        }

        if (
            !Number.isSafeInteger(originalPricePaise) ||
            !Number.isSafeInteger(discountAmountPaise) ||
            !Number.isSafeInteger(finalPricePaise) ||
            originalPricePaise <= 0 ||
            discountAmountPaise < 0 ||
            discountAmountPaise > originalPricePaise ||
            finalPricePaise <= 0 ||
            finalPricePaise !== originalPricePaise - discountAmountPaise
        ) {
            throw new ValidationError({
                price: "Invalid product pricing found. Please refresh your cart."
            });
        }

        // Get the coupon discount allocated to this cart item.
        const couponDiscountForItemPaise =
            item.couponDiscountPaise ?? 0;

        if (
            !Number.isSafeInteger(couponDiscountForItemPaise) ||
            couponDiscountForItemPaise < 0
        ) {
            throw new ValidationError({
                coupon: "Invalid product coupon discount found."
            });
        }

        // Calculate product totals.
        const originalItemTotalPaise =
            originalPricePaise * item.quantity;

        const discountedItemTotalPaise =
            finalPricePaise * item.quantity;

        const itemDiscountPaise =
            discountAmountPaise * item.quantity;

        // Coupon allocation is already for the complete cart item.
        const finalItemTotalPaise =
            discountedItemTotalPaise - couponDiscountForItemPaise;

        if (
            !Number.isSafeInteger(originalItemTotalPaise) ||
            !Number.isSafeInteger(discountedItemTotalPaise) ||
            !Number.isSafeInteger(itemDiscountPaise) ||
            !Number.isSafeInteger(finalItemTotalPaise) ||
            finalItemTotalPaise < 0 ||
            couponDiscountForItemPaise > discountedItemTotalPaise
        ) {
            throw new ValidationError({
                amount: "Product total is outside the allowed range."
            });
        }

        // Accumulate order totals.
        subtotalInPaise += originalItemTotalPaise;
        productDiscountInPaise += itemDiscountPaise;
        allocatedCouponDiscountInPaise += couponDiscountForItemPaise;

        if (
            !Number.isSafeInteger(subtotalInPaise) ||
            !Number.isSafeInteger(productDiscountInPaise) ||
            !Number.isSafeInteger(allocatedCouponDiscountInPaise)
        ) {
            throw new ValidationError({
                amount: "Order subtotal is outside the allowed range."
            });
        }

        return {
            ...item,

            itemTotal: finalItemTotalPaise / 100,

            originalItemTotal: originalItemTotalPaise / 100,

            itemDiscount: itemDiscountPaise / 100,

            couponDiscount: couponDiscountForItemPaise / 100
        };

    });

    // Calculate subtotal after product offers.
    const offerDiscountedSubtotalInPaise =
        subtotalInPaise - productDiscountInPaise;

    if (
        !Number.isSafeInteger(offerDiscountedSubtotalInPaise) ||
        offerDiscountedSubtotalInPaise < 0
    ) {
        throw new ValidationError({
            amount: "Invalid discounted subtotal."
        });
    }

    // Ensure allocated coupon discounts match the coupon total.
    if (allocatedCouponDiscountInPaise !== couponDiscountInPaise) {
        throw new ValidationError({
            coupon: "Coupon discount allocation does not match the total coupon discount."
        });
    }

    if (couponDiscountInPaise > offerDiscountedSubtotalInPaise) {
        throw new ValidationError({
            coupon: "Coupon discount cannot exceed the discounted subtotal."
        });
    }

    // Shipping eligibility uses the original subtotal.
    const shippingCharge = subtotalInPaise >= 50000 ? 0 : 50;

    const totalDiscountInPaise =
        productDiscountInPaise + couponDiscountInPaise;

    if (!Number.isSafeInteger(totalDiscountInPaise)) {
        throw new ValidationError({
            amount: "Total discount exceeds the allowed limit."
        });
    }

    const finalAmountInPaise =
        subtotalInPaise +
        shippingCharge * 100 -
        totalDiscountInPaise;

    if (
        !Number.isSafeInteger(finalAmountInPaise) ||
        finalAmountInPaise < 0
    ) {
        throw new ValidationError({
            amount: "Invalid final order amount."
        });
    }

    return {
        cartItems: updatedCartItems,

        subtotal: subtotalInPaise / 100,

        offerDiscountedSubtotal:
            offerDiscountedSubtotalInPaise / 100,

        productDiscount: productDiscountInPaise / 100,

        couponDiscount: couponDiscountInPaise / 100,

        totalDiscount: totalDiscountInPaise / 100,

        shippingCharge,

        finalAmount: finalAmountInPaise / 100
    };
};




const applyCheckoutCouponService = async(couponCode , userId) => {
    
    const expectedDelivery  = calculateExpectedDeliveryDate();
    
    const {cartItems} = await validateCartForCheckoutService(userId , expectedDelivery.latestDelivery);
    
    const couponData = await applyCouponService(couponCode , cartItems);
    
    const couponAllocations = allocateCouponDiscountService(cartItems , couponData.couponDiscountInPaise);
    
    const updatedCartItems = cartItems.map((item) => {
        
        const couponDiscountForItem = couponAllocations.get(item._id.toString()) || 0;
        
          return {
            ...item,
            couponDiscountPaise: couponDiscountForItem
        };
        
 });
    
    const checkoutTotals = calculateCheckoutTotalsService(updatedCartItems , couponData.couponDiscountInPaise);
    
    
    return {...checkoutTotals ,
         couponId: couponData.couponId,
        couponCode: couponData.couponCode,
        couponDiscountInPaise: couponData.couponDiscountInPaise,
    }
    
    
    
    
    
};



const removeCheckoutCouponService = async (userId) => {

    const expectedDelivery = calculateExpectedDeliveryDate();

    const { cartItems } = await validateCartForCheckoutService(
        userId,
        expectedDelivery.latestDelivery
    );

    // Recalculate checkout totals without coupon discount.
    const checkoutTotals = calculateCheckoutTotalsService(cartItems);

    return checkoutTotals;
};






const getcheckoutDataService = async (userId) =>  {
    
    const expectedDelivery = calculateExpectedDeliveryDate();
    
    const {cartItems}= await validateCartForCheckoutService(userId, expectedDelivery.latestDelivery);
    
    const addresses = await getUserAddresses(userId);
    
    const checkoutTotals = calculateCheckoutTotalsService(cartItems);
    
    const couponData = await getAvailableCouponsService(cartItems);
    
    const wallet = await getOrCreateWalletService(userId);
    
    return {
        
        ...checkoutTotals,
        addresses,expectedDelivery , 
        walletBalancePaise : wallet.balancePaise,
        availableCoupons :couponData.availableCoupons
    };
    
};







module.exports = { getcheckoutDataService, calculateCheckoutTotalsService, calculateExpectedDeliveryDate , applyCheckoutCouponService ,
    removeCheckoutCouponService
};




