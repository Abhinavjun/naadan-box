const {   validateCartForCheckoutService} = require("./cartService");

const { getUserAddresses } = require("./addressService");

const { getOrCreateWalletService } = require("./walletService");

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


const calculateCheckoutTotalsService = (cartItems) => {
    
    if(!Array.isArray(cartItems) || cartItems.length === 0) {
        throw new ValidationError({cart : "Your cart is empty. Add products before checkout"});
    }
    
    let subtotalInPaise = 0;
    let productDiscountInPaise = 0;
    
    const updatedCartItems = cartItems.map((item) => {
    
        if(!item || typeof item !== "object" || !item.variantId || typeof item.variantId !== "object" || Array.isArray(item.variantId)) {
            throw new ValidationError({cart:"Invalid product information found in your cart"});
        }
    
      
        const originalPricePaise = item.originalPricePaise;
        
        const discountAmountPaise = item.discountAmountPaise;
        
        const finalPricePaise = item.finalPricePaise;
        
        
        if(!Number.isSafeInteger(item.quantity) || item.quantity <=0) {
            throw new ValidationError({quantity : "Invalid product quantity found in your cart."});
        }
        
        
        if(!Number.isSafeInteger(originalPricePaise) || !Number.isSafeInteger(discountAmountPaise) || !Number.isSafeInteger(finalPricePaise) || originalPricePaise <= 0 || 
        discountAmountPaise <0 || finalPricePaise !== originalPricePaise - discountAmountPaise
    ) {
        throw new ValidationError ({price :"Invalid product pricing found.Please refresh your cart."});
    }
        
        
    
      const originalItemTotalPaise = originalPricePaise * item.quantity;
      const discountedItemTotalPaise = finalPricePaise * item.quantity;
      const itemDiscountPaise = discountAmountPaise * item.quantity;
        
        
        
      
      
         if (
            !Number.isSafeInteger(originalItemTotalPaise) ||
            !Number.isSafeInteger(discountedItemTotalPaise) ||
            !Number.isSafeInteger(itemDiscountPaise)
        ) {
            throw new ValidationError({
                amount: "Product total is outside the allowed range."
            });
        }
        
        
        subtotalInPaise += originalItemTotalPaise;
        productDiscountInPaise += itemDiscountPaise;
        
        
        if(!Number.isSafeInteger(subtotalInPaise) || !Number.isSafeInteger(productDiscountInPaise)) {
            
            throw new ValidationError({amount : "Order subtotal is outside the allowed range."});
            
        }
        
        
        
        
        return {
             ...item ,itemTotal: discountedItemTotalPaise / 100  ,
             originalItemTotal : originalItemTotalPaise / 100 ,
             itemDiscount  : itemDiscountPaise / 100
        };
      
    
    });
    
    
    
    
    const offerDiscountedSubtotalInPaise = subtotalInPaise - productDiscountInPaise;
    
    if(!Number.isSafeInteger(offerDiscountedSubtotalInPaise) || offerDiscountedSubtotalInPaise <0) {
        throw new ValidationError({amount :"Invalid discounted subtotal."});
    }
    
    
    
    
    const shippingCharge = subtotalInPaise >= 50000 ?0 :50;
    
    const couponDiscountInPaise =0;
    
    
    const totalDiscountInPaise = productDiscountInPaise + couponDiscountInPaise;
    
    const finalAmountInPaise = subtotalInPaise + shippingCharge *100 - totalDiscountInPaise;
    
    
    
    
    if(!Number.isSafeInteger(finalAmountInPaise) || finalAmountInPaise < 0) {
        throw new ValidationError({amount :"Invalid final order amount."});
    }
    
    
    
    
    
    return {
        cartItems: updatedCartItems,
        subtotal : subtotalInPaise / 100,
        offerDiscountedSubtotal : offerDiscountedSubtotalInPaise / 100,
        
        productDiscount : productDiscountInPaise / 100,
        
        couponDiscount : couponDiscountInPaise / 100,
        
        totalDiscount : totalDiscountInPaise / 100,
        
        shippingCharge,
        finalAmount : finalAmountInPaise / 100
    };
    
};


const getcheckoutDataService = async (userId) =>  {
    
    const expectedDelivery = calculateExpectedDeliveryDate();
    
    const {cartItems, cartTotals}= await validateCartForCheckoutService(userId, expectedDelivery.latestDelivery);
    
    const addresses = await getUserAddresses(userId);
    
    const checkoutTotals = calculateCheckoutTotalsService(cartItems);
    
    const wallet = await getOrCreateWalletService(userId);
    
    return {
        
        ...checkoutTotals,
        addresses,expectedDelivery , 
        walletBalancePaise : wallet.balancePaise
    };
    
};







module.exports = { getcheckoutDataService, calculateCheckoutTotalsService, calculateExpectedDeliveryDate};




