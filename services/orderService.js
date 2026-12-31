
const mongoose = require("mongoose");

const Order = require("../models/orderModel");
const OrderItem = require("../models/orderItemModel");
const Cart = require("../models/cartModel");
const Address = require("../models/addressModel");
const Product = require("../models/productModel");
const ProductVariant = require("../models/productVariantModel");
const InventoryBatch = require("../models/inventoryBatchModel");
const Category = require("../models/categoryModel");
const OfferUsage = require("../models/offerUsageModel");
const { calculateExpectedDeliveryDate } = require("./checkoutService");
const { calculateCartOffersService } = require("./offerCalculationService");

const { debitWalletService , creditWalletService } = require("./walletService");
const crypto = require("crypto");

const {reserveOfferUsageService,consumeOfferUsageService ,releaseOfferUsageService } = require("./offerUsageService");

const ValidationError = require("../utils/validationError");
const ReturnRequest = require("../models/returnRequestModel");

const {   getEligibleStockService, allocateStockByFEFO } = require("./inventoryService");
const razorpay = require("../config/razorpay");

const {  applyCouponService,allocateCouponDiscountService } = require("./couponService");

const { createInvoiceService } = require("./invoiceService");
const Invoice = require("../models/invoiceModel");



const validatePlaceOrderData = (data) => {

    const allowedFields = [
        "addressId",
        "paymentMethod",
        "couponCode"
    ];

    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new ValidationError({
            order: "Invalid order request."
        });
    }

    const unexpectedFields = Object.keys(data).filter(
        (field) => !allowedFields.includes(field)
    );

    if (unexpectedFields.length > 0) {
        throw new ValidationError({
            order: "Invalid fields found in order request."
        });
    }

    const { addressId, paymentMethod } = data;

    let couponCode = null;

    // Validate delivery address.
    if (
        typeof addressId !== "string" ||
        !mongoose.Types.ObjectId.isValid(addressId) ||
        !/^[a-fA-F0-9]{24}$/.test(addressId)
    ) {
        throw new ValidationError({
            addressId: "Please select a valid delivery address."
        });
    }

    // Validate payment method.
    if (
        typeof paymentMethod !== "string" ||
        !["COD", "WALLET"].includes(paymentMethod)
    ) {
        throw new ValidationError({
            paymentMethod: "Invalid payment method selected."
        });
    }

    // Validate optional coupon code.
    if (data.couponCode !== undefined && data.couponCode !== null) {

        if (typeof data.couponCode !== "string") {
            throw new ValidationError({
                couponCode: "Invalid coupon code."
            });
        }

        couponCode = data.couponCode.trim().toUpperCase();

        // Empty string means no coupon selected.
        if (couponCode === "") {
            couponCode = null;
        } else if (!/^[A-Z0-9_-]{3,30}$/.test(couponCode)) {
            throw new ValidationError({
                couponCode: "Invalid coupon code format."
            });
        }
    }

    return {
        addressId,
        paymentMethod,
        couponCode
    };
};

 
 
 const validateRazorpayOrderData = (data) => {
    
    
    const allowedFields =  [ "addressId" , "paymentMethod","couponCode"];
   
    let couponCode = null;
    
        if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new ValidationError({
            order: "Invalid payment request."
        });
    }
    
    
    
    const unexpectedFields = Object.keys(data).filter((field) => {
        return !allowedFields.includes(field);
    })
    
    
    if(unexpectedFields.length > 0) {
        throw new ValidationError({order : "Unexpected fields found in payment request."})
    }
    
    
    const  {addressId , paymentMethod} = data;
    
    
     if (
        typeof addressId !== "string" ||
        !mongoose.Types.ObjectId.isValid(addressId) ||
        !/^[a-fA-F0-9]{24}$/.test(addressId)
    ) {
        throw new ValidationError({
            addressId: "Please select a valid delivery address."
        });
    }
    
    
    
       if (paymentMethod !== "Razorpay") {
        throw new ValidationError({
            paymentMethod: "Invalid payment method selected."
        });
    }
    
    
    
    
    if (data.couponCode !== undefined && data.couponCode !== null) {

    if (typeof data.couponCode !== "string") {
        throw new ValidationError({
            couponCode: "Invalid coupon code."
        });
    }

    couponCode = data.couponCode.trim().toUpperCase();

    if (couponCode === "") {
        couponCode = null;
    } else if (!/^[A-Z0-9_-]{3,30}$/.test(couponCode)) {
        throw new ValidationError({
            couponCode: "Invalid coupon code format."
        });
    }
}
    
    return { addressId , paymentMethod, couponCode};
    
    
    
    
    
 }
 
 
 
 
 
 const validateIdempotencyKey = (idempotencyKey) => {
    
    if(typeof idempotencyKey !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
        
        throw new ValidationError ({ order :"Invalid order request. Please refresh and try again"});
        
        
    }
    return idempotencyKey
    
 }
 
 
 
 
 
 
 
 
 const validateOrderAddressService = async(addressId, userId, session = null) => {
    
    
    
    if(!userId || !mongoose.Types.ObjectId.isValid(userId) ||  !/^[a-fA-F0-9]{24}$/.test(String(userId))) {
        
        throw new ValidationError({  user : "Invalid user information"});
    }

    
    const addressQuery = Address.findOne({_id:addressId, userId : userId})
    
    
    if(session) {
        addressQuery.session(session);
    }
    
    
    const address = await addressQuery.lean();
    
    
    if(!address) {
        throw new ValidationError({ addressId : "Selected delivery address was not found. Please select a valid address"})
    }
    
    
    
    return address;
    
 }
 
 
 const getOrderCartItemsService = async (userId,session= null) => {
    
    
    if(!userId || !mongoose.Types.ObjectId.isValid(userId) ||   !/^[a-fA-F0-9]{24}$/.test(String(userId)) ) {
        throw new ValidationError({user : "Invalid user information"})
    }
    
    const cartQuery = Cart.find({userId : userId})  .populate({path:"variantId" , match:{isActive: true} ,
    
       select :"variantName price minimumSellingPrice productId", populate :{path: "productId", match : {isActive : true }, 
    select : "name images categoryId" , 
    populate :  {path :"categoryId", match:{isActive: true}, select : "name"}}
    
    });
    
    
    
    // attaching the transaction session if its provided
    if(session ) {
        cartQuery.session(session)
    }
    
    
    const cartItems = await cartQuery.lean();
    
    
    if(!cartItems || cartItems.length === 0) {
        throw new ValidationError ({cart :"Your cart is empty. Please add product"});
    }
    
    
    // validating product and variant availability
    
    
    
    for(const item of cartItems) {
        
        
        if (
            !item.variantId ||
            !item.variantId.productId
        ) {
            throw new ValidationError({
                cart: "One or more products in your cart are no longer available. Please update your cart."
            });
        }
        
        
        if (
            !Number.isSafeInteger(item.quantity) ||
            item.quantity < 1 ||
            item.quantity > 10
        ) {
            throw new ValidationError({
                quantity: "Invalid product quantity found in your cart."
            });
        }
        
        
    }
    
    

    
    return cartItems;
  
    
 }
 
 
 
 const validateOrderStockService = async(cartItems , expectedDeliveryDate , session = null) => {
    
    
    if(!Array.isArray(cartItems) || cartItems.length === 0 ) {
        
        throw new ValidationError({cart : "Your cart is empty. Please add products before placing an order"})
        
    }
    
    // checking eligible stock for every cart item.
    
    const validatedCartItems = [];
    
    for( const item of cartItems) {
        
        // the service we use in inventory batch
        const stockData = await getEligibleStockService( String(item.variantId._id), expectedDeliveryDate, session);
        
        
        if(stockData.totalEligibleStock  < item.quantity) {
            throw new ValidationError ({stock :`Insufficient eligible stock available for ${item.variantId.productId.name} (${item.variantId.variantName}). Please update your cart.`})
        }
        
        
        
        validatedCartItems.push({...item, stockData, availableStock : stockData.totalEligibleStock , 
            isAvailable : true
        });
        
    }
    
    return validatedCartItems;
    
    
 }
 
 
 
 // finding which are the batches  we have to use
 
 const allocateOrderStockService = (cartItems) => {
    
    
      if (!Array.isArray(cartItems) || cartItems.length === 0) {
        throw new ValidationError({
            cart: "No cart items available for stock allocation."
        });
    }

    
    const allocatedCartItems = [];
    
    
    // allocate batch for every item in cart
    
    for(const item of cartItems) {
        
        
        if (
            !item ||
            typeof item !== "object" ||
            !item.stockData ||
            !Array.isArray(item.stockData.eligibleBatches) ||
            !Number.isSafeInteger(item.quantity) ||
            item.quantity <= 0
        ) {
            throw new ValidationError({
                stock: "Invalid product or inventory information. Please try again."
            });
        }
        
        
        const stockAllocation = allocateStockByFEFO(item.stockData.eligibleBatches, item.quantity);
        
        
        
        if (
            !stockAllocation ||
            !Array.isArray(stockAllocation.allocations) ||
            stockAllocation.totalAllocatedQuantity !== item.quantity
        ) {
            throw new ValidationError({
                stock: "Unable to allocate the required product stock."
            });
        }
        
        
        
        
        allocatedCartItems.push({...item, stockAllocation : stockAllocation.allocations});
        
        
        
    }
    
    return allocatedCartItems;
    
    
    
 }
 
 
 const deductOrderStockService = async(cartItems , session) => {

    if(!Array.isArray(cartItems) || cartItems.length === 0) {

        throw new ValidationError({ cart :"No cart items available for stock deduction"});

    }

    if(!session || typeof session.inTransaction !== "function" || !session.inTransaction()) {
        throw new Error("An active transaction session is required for stock deduction.")
    }


    for(const item of cartItems) {

        if(!item || !item.variantId || !mongoose.Types.ObjectId.isValid(item.variantId._id) || !item.stockData || 

    !(item.stockData.minimumExpiryDate instanceof Date) ||
            Number.isNaN(item.stockData.minimumExpiryDate.getTime()) ||
            !Array.isArray(item.stockAllocation) ||
            item.stockAllocation.length === 0 || !Number.isSafeInteger(item.quantity) || item.quantity <1

        ) {
            throw new ValidationError ({stock :"Invalid stock information found during stock deduction"});
        }


        let totalAllocatedQuantity =0;

        const allocatedBatchIds = new Set();

        for(const allocation of item.stockAllocation) { 
            
if(!allocation || !allocation.batchId || !mongoose.Types.ObjectId.isValid (allocation.batchId) ||          allocation.allocatedQuantity <= 0     ) {

            throw new ValidationError({stock : " Invalid stock allocation found during stock deduction"})
         };

         const batchId = String(allocation.batchId);

         if(allocatedBatchIds.has(batchId)) {
            throw new ValidationError ({stock:"Duplicate inventory batch found during deduction"});

         }

         allocatedBatchIds.add(batchId);

       totalAllocatedQuantity += allocation.allocatedQuantity;

       if(!Number.isSafeInteger(totalAllocatedQuantity)) {
        throw new ValidationError({ stock :"Invalid total allocated quantity found during stock deduction"});

       }

        }

        if(totalAllocatedQuantity !== item.quantity) {

            throw new ValidationError({stock : "Allocated stock quantity does not match the ordered quantity."});

        }

        for(const allocation of item.stockAllocation) {

          const result = await InventoryBatch.updateOne({ _id : allocation.batchId ,

            variantId : item.variantId._id, isActive: true, 
            quantity : {$gte :  allocation.allocatedQuantity} ,  expiryDate :{$gte : item.stockData.minimumExpiryDate}
        }   ,

        {
            $inc : { quantity : -allocation.allocatedQuantity}

        } , {  session  }


    );


    if(result.matchedCount !== 1) {
        throw new ValidationError({ stock : "Inventory stock has changed or is no longer eligible. Please try placing your order again."})

    }

        }

    }

    return true;


 };

 
 
const calculateOrderTotalService = ( cartItems,   couponDiscountInPaise = 0, couponAllocations = new Map()) => {

    if (!Array.isArray(cartItems) || cartItems.length === 0) {
        throw new ValidationError({
            cart: "No cart items available for order calculation."
        });
    }

    if (
        !Number.isSafeInteger(couponDiscountInPaise) ||
        couponDiscountInPaise < 0
    ) {
        throw new ValidationError({
            coupon: "Invalid coupon discount amount."
        });
    }

    // Validate coupon allocation Map.
    if (!(couponAllocations instanceof Map)) {
        throw new ValidationError({
            coupon: "Invalid coupon allocation information."
        });
    }

    let allocatedCouponDiscountInPaise = 0;

    for (const [cartItemId, discount] of couponAllocations) {

        if (
            !mongoose.isValidObjectId(cartItemId) ||
            !Number.isSafeInteger(discount) ||
            discount < 0
        ) {
            throw new ValidationError({
                coupon: "Invalid coupon discount allocation."
            });
        }

        allocatedCouponDiscountInPaise += discount;

        if (!Number.isSafeInteger(allocatedCouponDiscountInPaise)) {
            throw new ValidationError({
                coupon: "Total coupon discount exceeds the allowed limit."
            });
        }
    }

    if (allocatedCouponDiscountInPaise !== couponDiscountInPaise) {
        throw new ValidationError({
            coupon: "Coupon allocation does not match the total coupon discount."
        });
    }

    let subtotalInPaise = 0;
    let productDiscountInPaise = 0;

    // Calculate individual product details.
    const updatedCartItem = cartItems.map((item) => {

        if (
            !item ||
            !item.variantId ||
            !Number.isFinite(item.variantId.price) ||
            item.variantId.price <= 0 ||
            item.variantId.price > 99999999
        ) {
            throw new ValidationError({
                price: "Invalid product price was found. Please try again."
            });
        }

        if (
            !Number.isSafeInteger(item.quantity) ||
            item.quantity < 1 ||
            item.quantity > 10
        ) {
            throw new ValidationError({
                quantity: "Invalid product quantity found in your cart."
            });
        }

        const originalPricePaise = item.originalPricePaise;
        const discountAmountPaise = item.discountAmountPaise;
        const finalPricePaise = item.finalPricePaise;

        if (
            !Number.isSafeInteger(originalPricePaise) ||
            originalPricePaise <= 0 ||
            !Number.isSafeInteger(discountAmountPaise) ||
            discountAmountPaise < 0 ||
            !Number.isSafeInteger(finalPricePaise) ||
            finalPricePaise <= 0 ||
            originalPricePaise !== Math.round(item.variantId.price * 100) ||
            originalPricePaise - discountAmountPaise !== finalPricePaise
        ) {
            throw new ValidationError({
                price: "Invalid product offer calculation. Please refresh and try again."
            });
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

        if (
            !Number.isSafeInteger(subtotalInPaise) ||
            !Number.isSafeInteger(productDiscountInPaise)
        ) {
            throw new ValidationError({
                amount: "Order subtotal is outside the allowed range."
            });
        }

        // Get coupon discount allocated to this cart item.
        const cartItemId = item._id?.toString();

        if (!mongoose.isValidObjectId(cartItemId)) {
            throw new ValidationError({
                cart: "Invalid cart item information."
            });
        }

        const itemCouponDiscountInPaise =   couponAllocations.get(cartItemId) ?? 0;

        const minimumSellingPricePaise = item.minimumSellingPricePaise;

        const maximumCouponDiscountInPaise =   (finalPricePaise - minimumSellingPricePaise) * item.quantity;

        if (
            !Number.isSafeInteger(minimumSellingPricePaise) ||
            minimumSellingPricePaise < 0 ||
            minimumSellingPricePaise > finalPricePaise ||
            !Number.isSafeInteger(maximumCouponDiscountInPaise) ||
            !Number.isSafeInteger(itemCouponDiscountInPaise) ||
            itemCouponDiscountInPaise < 0 ||
            itemCouponDiscountInPaise > maximumCouponDiscountInPaise
        ) {
            throw new ValidationError({
                coupon: "Coupon discount exceeds the allowed product discount."
            });
        }

        const finalItemTotalPaise =
            discountedItemTotalPaise - itemCouponDiscountInPaise;

        if (
            !Number.isSafeInteger(finalItemTotalPaise) ||
            finalItemTotalPaise <= 0
        ) {
            throw new ValidationError({
                amount: "Invalid final product amount after coupon discount."
            });
        }

        return {
            ...item,
            itemTotal: finalItemTotalPaise / 100
        };

    });

    const discountedSubtotalInPaise = subtotalInPaise - productDiscountInPaise;

    if (
        !Number.isSafeInteger(discountedSubtotalInPaise) ||
        discountedSubtotalInPaise < 0
    ) {
        throw new ValidationError({
            amount: "Invalid discounted order subtotal."
        });
    }

    if (couponDiscountInPaise > discountedSubtotalInPaise) {
        throw new ValidationError({
            coupon: "Coupon discount cannot exceed the discounted subtotal."
        });
    }

    const totalDiscountInPaise = productDiscountInPaise + couponDiscountInPaise;

    if (!Number.isSafeInteger(totalDiscountInPaise)) {
        throw new ValidationError({
            amount: "Total discount exceeds the allowed limit."
        });
    }

    const shippingChargeInPaise = subtotalInPaise >= 50000 ? 0 : 5000;

    const finalAmountInPaise =subtotalInPaise + shippingChargeInPaise - totalDiscountInPaise;

    if (
        !Number.isSafeInteger(finalAmountInPaise) ||
        finalAmountInPaise < 0
    ) {
        throw new ValidationError({
            amount: "Invalid final order amount."
        });
    }

    return {

        cartItems: updatedCartItem,

        subtotal: subtotalInPaise / 100,

        productDiscount: productDiscountInPaise / 100,

        couponDiscount: couponDiscountInPaise / 100,

        totalDiscount: totalDiscountInPaise / 100,

        shippingCharge: shippingChargeInPaise / 100,

        finalAmount: finalAmountInPaise / 100

    };

};

 
 
 
 
 
 
 
const prepareOrderItemsData = (cartItems, couponAllocations = new Map()) => {

    if (!Array.isArray(cartItems) || cartItems.length === 0) {
        throw new ValidationError({
            cart: "No cart items available to create order items."
        });
    }

    if (!(couponAllocations instanceof Map)) {
        throw new ValidationError({
            coupon: "Invalid coupon allocation information."
        });
    }

    const cartItemIds = new Set();
    let totalCouponDiscountInPaise = 0;

    // Validate coupon allocation entries.
    for (const [cartItemId, discount] of couponAllocations) {

        if (
            !mongoose.isValidObjectId(cartItemId) ||
            !Number.isSafeInteger(discount) ||
            discount < 0
        ) {
            throw new ValidationError({
                coupon: "Invalid coupon discount allocation."
            });
        }

        if (cartItemIds.has(cartItemId.toString())) {
            throw new ValidationError({
                coupon: "Duplicate cart item allocation found."
            });
        }

        cartItemIds.add(cartItemId.toString());

        totalCouponDiscountInPaise += discount;

        if (!Number.isSafeInteger(totalCouponDiscountInPaise)) {
            throw new ValidationError({
                coupon: "Total coupon discount exceeds the allowed limit."
            });
        }
    }

    const orderItemIds = new Set();

    const orderItemsData = cartItems.map((item) => {

        // Validate product and variant information.
        if (
            !item ||
            !item.variantId ||
            !item.variantId.productId ||
            !mongoose.Types.ObjectId.isValid(item._id) ||
            !mongoose.Types.ObjectId.isValid(item.variantId._id) ||
            !mongoose.Types.ObjectId.isValid(item.variantId.productId._id) ||
            typeof item.variantId.productId.name !== "string" ||
            !item.variantId.productId.name.trim() ||
            typeof item.variantId.variantName !== "string" ||
            !item.variantId.variantName.trim()
        ) {
            throw new ValidationError({
                product: "Invalid product information found while preparing your order."
            });
        }

        const cartItemId = item._id.toString();

        // Prevent duplicate cart items.
        if (orderItemIds.has(cartItemId)) {
            throw new ValidationError({
                cart: "Duplicate cart item found."
            });
        }

        orderItemIds.add(cartItemId);

        // Validate price, quantity and item total.
        if (
            typeof item.variantId.price !== "number" ||
            !Number.isFinite(item.variantId.price) ||
            item.variantId.price <= 0 ||
            item.variantId.price > 99999999 ||
            !Number.isSafeInteger(item.quantity) ||
            item.quantity < 1 ||
            item.quantity > 10 ||
            typeof item.itemTotal !== "number" ||
            !Number.isFinite(item.itemTotal) ||
            item.itemTotal <= 0
        ) {
            throw new ValidationError({
                amount: "Invalid order item information."
            });
        }

        const originalPricePaise = item.originalPricePaise;
        const discountAmountPaise = item.discountAmountPaise;
        const finalPricePaise = item.finalPricePaise;
        const minimumSellingPricePaise = item.minimumSellingPricePaise;

        const itemTotalInPaise = Math.round(item.itemTotal * 100);

        if (
            !Number.isSafeInteger(originalPricePaise) ||
            originalPricePaise <= 0 ||
            !Number.isSafeInteger(discountAmountPaise) ||
            discountAmountPaise < 0 ||
            discountAmountPaise > originalPricePaise ||
            !Number.isSafeInteger(finalPricePaise) ||
            finalPricePaise <= 0 ||
            !Number.isSafeInteger(minimumSellingPricePaise) ||
            minimumSellingPricePaise < 0 ||
            minimumSellingPricePaise > finalPricePaise ||
            originalPricePaise !== Math.round(item.variantId.price * 100) ||
            originalPricePaise - discountAmountPaise !== finalPricePaise
        ) {
            throw new ValidationError({
                amount: "Invalid product pricing information."
            });
        }

        // Get the coupon discount allocated to this cart item.
        const couponDiscountInPaise =
            couponAllocations.get(cartItemId) ?? 0;

        const maximumCouponDiscountInPaise =
            (finalPricePaise - minimumSellingPricePaise) * item.quantity;

        if (
            !Number.isSafeInteger(maximumCouponDiscountInPaise) ||
            !Number.isSafeInteger(couponDiscountInPaise) ||
            couponDiscountInPaise < 0 ||
            couponDiscountInPaise > maximumCouponDiscountInPaise
        ) {
            throw new ValidationError({
                coupon: "Coupon discount exceeds the allowed product discount."
            });
        }

        // Calculate expected item total after coupon discount.
        const expectedItemTotalInPaise =
            (finalPricePaise * item.quantity) - couponDiscountInPaise;

        if (
            !Number.isSafeInteger(itemTotalInPaise) ||
            itemTotalInPaise <= 0 ||
            !Number.isSafeInteger(expectedItemTotalInPaise) ||
            itemTotalInPaise !== expectedItemTotalInPaise
        ) {
            throw new ValidationError({
                amount: "Order item total does not match the product and coupon discounts."
            });
        }

        // Validate stock allocation.
        if (
            !Array.isArray(item.stockAllocation) ||
            item.stockAllocation.length === 0
        ) {
            throw new ValidationError({
                stock: "Stock allocation information is missing."
            });
        }

        let totalAllocatedQuantity = 0;
        const allocatedBatchIds = new Set();

        // Prepare stock allocation snapshots.
        const stockAllocation = item.stockAllocation.map((allocation) => {

            if (
                !allocation ||
                !mongoose.Types.ObjectId.isValid(allocation.batchId) ||
                typeof allocation.batchNumber !== "string" ||
                !allocation.batchNumber.trim() ||
                allocation.batchNumber.length > 50 ||
                !Number.isSafeInteger(allocation.allocatedQuantity) ||
                allocation.allocatedQuantity <= 0 ||
                typeof allocation.expiryDate !== "string" ||
                !/^\d{4}-\d{2}-\d{2}$/.test(allocation.expiryDate)
            ) {
                throw new ValidationError({
                    stock: "Invalid stock allocation information."
                });
            }

            const expiryDate = new Date(
                `${allocation.expiryDate}T00:00:00.000Z`
            );

            if (
                Number.isNaN(expiryDate.getTime()) ||
                expiryDate.toISOString().split("T")[0] !== allocation.expiryDate
            ) {
                throw new ValidationError({
                    stock: "Invalid inventory batch expiry date."
                });
            }

            const batchId = String(allocation.batchId);

            if (allocatedBatchIds.has(batchId)) {
                throw new ValidationError({
                    stock: "Duplicate inventory batch found in stock allocation."
                });
            }

            allocatedBatchIds.add(batchId);

            totalAllocatedQuantity += allocation.allocatedQuantity;

            if (!Number.isSafeInteger(totalAllocatedQuantity)) {
                throw new ValidationError({
                    stock: "Invalid total allocated quantity."
                });
            }

            return {
                batchId: allocation.batchId,
                batchNumber: allocation.batchNumber,
                allocatedQuantity: allocation.allocatedQuantity,
                expiryDate: allocation.expiryDate
            };
        });

        if (totalAllocatedQuantity !== item.quantity) {
            throw new ValidationError({
                stock: "Allocated stock quantity does not match the ordered quantity."
            });
        }

        return {

            cartItemId: item._id,
            productId: item.variantId.productId._id,
            variantId: item.variantId._id,
            productName: item.variantId.productId.name,
            variantName: item.variantId.variantName,

            // Price snapshots in rupees.
            originalPrice: originalPricePaise / 100,
            price: finalPricePaise / 100,
            offerDiscount: discountAmountPaise / 100,
            couponDiscount: couponDiscountInPaise / 100,

            // Applied offer information.
            appliedOfferId: item.appliedOffer?.offerId || null,
            appliedOfferType: item.appliedOffer?.offerType || null,

            quantity: item.quantity,
            itemTotal: itemTotalInPaise / 100,
            stockAllocations: stockAllocation
        };
    });

    // Ensure every allocation belongs to an actual order item.
    for (const cartItemId of cartItemIds) {

        if (!orderItemIds.has(cartItemId)) {
            throw new ValidationError({
                coupon: "Coupon allocation contains an unknown cart item."
            });
        }
    }

    return orderItemsData;
};








const placeOrderService = async(data, userId, idempotencyKey) => {
    
    const validatedData = validatePlaceOrderData(data);
    
const validatedIdempotencyKey = validateIdempotencyKey(idempotencyKey);    
    
     if (
        !userId ||
        !mongoose.Types.ObjectId.isValid(userId) ||
        !/^[a-fA-F0-9]{24}$/.test(String(userId))
    ) {
        throw new ValidationError({
            user: "Invalid user information."
        });

    }
    
    
    const requestFingerprint= crypto.createHash("sha256")
    .update(JSON.stringify({ userId : String(userId) , 
        addressId : validatedData.addressId.toLowerCase(),
        paymentMethod : validatedData.paymentMethod,
        couponCode : validatedData.couponCode
        
    })). digest("hex");
    
    
    const existingOrder = await Order.findOne({userId,idempotencyKey : validatedIdempotencyKey}).select("orderId requestFingerprint").lean();
    
    
    if(existingOrder) {
        
        if(existingOrder.requestFingerprint !== requestFingerprint) {
            
            throw new ValidationError({ order : "This order request has already been used with different details. Please refresh and try again."});
             
        }
        
        
        
        return {orderId :existingOrder.orderId};
    }
    
    
    const session = await mongoose.startSession();
    
    const orderId =  `NB${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
    
    
    let createdOrder;
    
    try {
        
        await session.withTransaction(async() => {
            
            const address = await validateOrderAddressService(validatedData.addressId,userId,session);
            
            const expectedDelivery = calculateExpectedDeliveryDate();
            
            const cartItems = await getOrderCartItemsService(userId, session);
            
            
            const stockvalidatedCartItems = await validateOrderStockService(cartItems,expectedDelivery.latestDelivery , session);
            
            const cartItemsWithOffers = await calculateCartOffersService(stockvalidatedCartItems);
            
            
           const allocatedCartItems = allocateOrderStockService(cartItemsWithOffers);

let couponDetails = null;
let couponDiscountInPaise = 0;
let couponAllocations = new Map();

if (validatedData.couponCode) {

couponDetails = await applyCouponService(
        validatedData.couponCode,
        allocatedCartItems
    );

    couponDiscountInPaise = couponDetails.couponDiscountInPaise;

    couponAllocations = allocateCouponDiscountService( allocatedCartItems, couponDiscountInPaise);
}

const orderTotals = calculateOrderTotalService( allocatedCartItems,  couponDiscountInPaise , couponAllocations);

const orderItemsData = prepareOrderItemsData( orderTotals.cartItems,couponAllocations );
            
            await deductOrderStockService(orderTotals.cartItems , session);
            
            
            
             const orderData = {
                orderId,
                userId,
                idempotencyKey : validatedIdempotencyKey,
                requestFingerprint,
                address: {
                    fullName: address.fullName,
                    phone: address.phone,
                    addressLine: address.addressLine,
                    city: address.city,
                    state: address.state,
                    pincode: address.pincode,
                    landmark: address.landmark,
                    addressType: address.addressType
                },
                subtotal: orderTotals.subtotal,
                productDiscount: orderTotals.productDiscount,
                couponDiscount: orderTotals.couponDiscount,
                couponId: couponDetails?.couponId || null,
                couponCode: couponDetails?.couponCode || null,
                totalDiscount: orderTotals.totalDiscount,
                shippingCharge: orderTotals.shippingCharge,
                finalAmount: orderTotals.finalAmount,
                paymentMethod: validatedData.paymentMethod,
                paymentStatus:  validatedData.paymentMethod === "WALLET"? "Paid": "Pending",
                paymentCompletedAt : validatedData.paymentMethod === "WALLET" ? new Date() : null ,
                
                orderStatus: "Placed",
                statusHistory: [ { status: "Placed" }],
                expectedDelivery
            };
            
            
            const [order] = await Order.create([orderData], {session});
            
            
            
            if(validatedData.paymentMethod === "WALLET") {
                
                const amountPaise = Math.round(orderTotals.finalAmount * 100);
                
                
                   if (
        !Number.isSafeInteger(amountPaise) ||
        amountPaise <= 0 ||
        Math.abs(orderTotals.finalAmount * 100 - amountPaise) > 0.000001
    ) {
        throw new ValidationError({
            amount: "Invalid order payment amount."
        });
    }
    
    await debitWalletService (
        { userId : String(userId),
             amountPaise, 
            source :"ORDER_PAYMENT" ,
            referenceId :order._id,
            idempotencyKey :`ORDER_PAYMENT:${order._id}`,
            description : `Payment for order ${order.orderId}`
            
            
            } ,
        session
            
            
        );
    
    
                
                
            }
            
            
            
            
            
            const orderItems = orderItemsData.map((item) => ({...item, orderId : order._id}));
            
            
           const insertedOrderItems = await OrderItem.insertMany(orderItems, {session});
            
            // get the unique offer ids applied to this order
            
            const appliedOfferIds = [...new Set(orderTotals.cartItems.filter(item => item.appliedOffer?.offerId)
                .map(item => item.appliedOffer.offerId.toString())
            )]
            
            
            for (const offerId of appliedOfferIds) {
                
                const offerUsage = await reserveOfferUsageService( offerId, userId, order._id.toString() , session);
                
                await consumeOfferUsageService(offerUsage._id.toString(), session);
                
            }
                        
            const cartItemsIds = cartItems.map((item) => item._id);
            
            
            const deletedCartItems = await Cart.deleteMany( { _id: {$in : cartItemsIds}, userId}, {session});
            
            if(deletedCartItems.deletedCount !== cartItems.length) {
                
                throw new ValidationError({cart : "Your cart has changed. Please try placing your order again."});
                
            }
            
            await createInvoiceService({order , orderItems: insertedOrderItems , session});
            
            createdOrder = order;
            
        });
        
        
        return { orderId : createdOrder.orderId};
    
        
    } catch(error) {
        
        if(error.code === 11000) {
            
            const existingOrder = await Order.findOne({userId, idempotencyKey : validatedIdempotencyKey}).select("orderId requestFingerprint").lean();
            
            if(existingOrder) {
                
                
                
                if(existingOrder.requestFingerprint !== requestFingerprint) {
                    throw new ValidationError({order : "This order request has already been used with different details. Please refresh and try again."})
                    
                }
                return {orderId : existingOrder.orderId};
                
            }
            
        }
        
        throw error;
        
    } finally {
         
        await session.endSession();
    }
    
};




const createRazorpayPendingOrderService  = async(data , userId , idempotencyKey ) => {
    
    const validatedData = validateRazorpayOrderData(data);
const validatedIdempotencyKey = validateIdempotencyKey(idempotencyKey);    
    
        if (
        !userId ||
        !mongoose.Types.ObjectId.isValid(userId) ||
        !/^[a-fA-F0-9]{24}$/.test(String(userId))
    ) {
        throw new ValidationError({
            user: "Invalid user information."
        });
    }
    
    
    
    
      const requestFingerprint = crypto.createHash("sha256")
        .update(JSON.stringify({
            userId: String(userId),
            addressId: validatedData.addressId.toLowerCase(),
            paymentMethod: validatedData.paymentMethod,
            couponCode : validatedData.couponCode
        }))
        .digest("hex");
        
        
        const existingOrder = await Order.findOne({userId, idempotencyKey : validatedIdempotencyKey})
        
        .select("orderId requestFingerprint paymentStatus orderStatus paymentExpiresAt  finalAmount razorpayOrderId")
        .lean();
        
        
        
        
        if(existingOrder) {
            
            
            if(existingOrder.requestFingerprint  !== requestFingerprint) {
                throw new ValidationError({order : "This order request has already been used with differnent details. Please refresh and try again."});
            }
            
            
            if(existingOrder.paymentStatus === "Paid" && existingOrder.orderStatus !== "Cancelled") {
                
                return {
                    orderId :existingOrder.orderId,
                    finalAmount : existingOrder.finalAmount,
                    paymentExpiresAt : existingOrder.paymentExpiresAt,
                    razorpayOrderId : existingOrder.razorpayOrderId
                };
                
            }
            
            
            
            if(existingOrder.orderStatus !== "Pending Payment" || !existingOrder.paymentExpiresAt  || existingOrder.paymentExpiresAt <= new Date()) {
                throw new ValidationError ({order : "This payment session has expired. Please start checkout again"});
            }
            
            
            return  {
                orderId : existingOrder.orderId,
                finalAmount :existingOrder.finalAmount ,
                paymentExpiresAt : existingOrder.paymentExpiresAt,
                razorpayOrderId : existingOrder.razorpayOrderId
                
                
            };
        
        }
        
        
        const paymentExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
        
        const session = await mongoose.startSession();
        
        const orderId = `NB${crypto.randomBytes(8).toString("hex").toUpperCase()}`;
        
        
        
        let createdOrder ;
        
        
        try  {
            
            await session.withTransaction (async () => {
                
                const address = await validateOrderAddressService(
                    validatedData.addressId , userId , session
                );
                
                
                const expectedDelivery = calculateExpectedDeliveryDate();
                
                const cartItems = await getOrderCartItemsService(userId , session);
                
                const stockValidatedCartItems = await validateOrderStockService(cartItems , expectedDelivery.latestDelivery , session);
                
                
                //again cal offers
                
                const cartItemsWithOffers = await calculateCartOffersService(stockValidatedCartItems);
                
                
                                //allocate invent using FEFO

                const allocatedCartItems = allocateOrderStockService(cartItemsWithOffers)
                
                
                
              
                let couponDetails = null;
             let couponDiscountInPaise = 0;
             let couponAllocations = new Map();

if (validatedData.couponCode) {

    couponDetails = await applyCouponService(   validatedData.couponCode, allocatedCartItems);

    couponDiscountInPaise = couponDetails.couponDiscountInPaise;

    couponAllocations = allocateCouponDiscountService(    allocatedCartItems,couponDiscountInPaise);
}

const orderTotals = calculateOrderTotalService(   allocatedCartItems, couponDiscountInPaise,couponAllocations );

const orderItemsData = prepareOrderItemsData( orderTotals.cartItems,   couponAllocations);
                
                // deduct stock in a active transaction
                await deductOrderStockService(orderTotals.cartItems , session);
                
                
                  // Prepare  order.
            const orderData = {
                orderId,
                userId,
                idempotencyKey: validatedIdempotencyKey,
                requestFingerprint,

                address: {
                    fullName: address.fullName,
                    phone: address.phone,
                    addressLine: address.addressLine,
                    city: address.city,
                    state: address.state,
                    pincode: address.pincode,
                    landmark: address.landmark,
                    addressType: address.addressType
                },

                subtotal: orderTotals.subtotal,
                productDiscount: orderTotals.productDiscount,
                couponDiscount: orderTotals.couponDiscount,
                couponId: couponDetails?.couponId || null,
                couponCode: couponDetails?.couponCode || null,
                totalDiscount: orderTotals.totalDiscount,
                shippingCharge: orderTotals.shippingCharge,
                finalAmount: orderTotals.finalAmount,

                paymentMethod: "Razorpay",
                paymentStatus: "Pending",
                paymentExpiresAt,

                razorpayOrderId: null,
                razorpayPaymentId: null,
                paymentCompletedAt: null,

                orderStatus: "Pending Payment",
                statusHistory: [
                    {
                        status: "Pending Payment"
                    }
                ],

                expectedDelivery
            };
            
            
            const [order] = await Order.create([orderData], {session});
            
            // attach the order ID to every other order item.
            const orderItems = orderItemsData.map((item) => ({ ...item , orderId : order._id}));
            
            await OrderItem.insertMany (orderItems , {session});
            
            
            
            const appliedOfferIds = [...new Set(orderTotals.cartItems
                
                .filter(item => item.appliedOffer?.offerId)
                .map(item => item.appliedOffer.offerId.toString())
                
            )];
            
            
            
            // reserve the offerUsage without consuming it 
            
            for(const offerId of appliedOfferIds) {
                
                
                await reserveOfferUsageService(offerId , userId, order._id.toString() , session);
                
            }
            
            createdOrder = order ;
               
                
            });
            
            return {
                orderId : createdOrder.orderId ,
                finalAmount : createdOrder.finalAmount,
                paymentExpiresAt : createdOrder.paymentExpiresAt,
                razorpayOrderId : createdOrder.razorpayOrderId
            };
            
            
       
        } catch(error) {
            
            if(error.code === 11000) {
                
                const duplicateOrder = await Order.findOne({userId , idempotencyKey : validatedIdempotencyKey})
                .select("orderId requestFingerprint paymentStatus orderStatus paymentExpiresAt finalAmount razorpayOrderId")
                .lean();
                
                
                if(duplicateOrder) {
                    if(duplicateOrder.requestFingerprint !== requestFingerprint) {
                        
                        throw new ValidationError({order :"This order request has already been used with different details. Please try again."})
                        
                    }
                    
          if (
                    duplicateOrder.orderStatus === "Pending Payment" &&
                    duplicateOrder.paymentStatus === "Pending" &&
                    duplicateOrder.paymentExpiresAt > new Date()
                ) {
                    return {
                        orderId: duplicateOrder.orderId,
                        finalAmount: duplicateOrder.finalAmount,
                        paymentExpiresAt: duplicateOrder.paymentExpiresAt,
                        razorpayOrderId: duplicateOrder.razorpayOrderId
                    };
                }           
                                
                }
                
                
            } 
            throw error;
            
        
        
        } finally {
            
            await session.endSession();
        }
    
    
};


const createRazorpayGatewayOrderService = async(orderId , userId) => {
    
      if (typeof orderId !== "string" || !/^NB[A-F0-9]{16}$/.test(orderId)) {
        throw new ValidationError({
            order: "Invalid order ID."
        });
    }
    
    
     if (
        typeof userId !== "string" ||
        !mongoose.Types.ObjectId.isValid(userId) ||
        !/^[a-fA-F0-9]{24}$/.test(userId)
    ) {
        throw new ValidationError({
            user: "Invalid user information."
        });
    }
    
    
    const order = await Order.findOne({orderId , userId , paymentMethod : "Razorpay"})
    .select("orderId finalAmount paymentStatus orderStatus paymentExpiresAt razorpayOrderId")
    .lean()
    
    
    
    if(!order) {
        throw new ValidationError({order : "Order not found."});
        
    }
    
    
    // payment must be in pending 
    
    
       if (
        order.paymentStatus !== "Pending" ||
        order.orderStatus !== "Pending Payment"
    ) {
        throw new ValidationError({
            payment: "This order is not eligible for payment."
        });
    }
    
    
    
     if (
        !order.paymentExpiresAt ||
        order.paymentExpiresAt <= new Date()
    ) {
        throw new ValidationError({
            payment: "Your payment session has expired. Please start checkout again."
        });
    }
    
    
    
    // if razorpay order exist reuse it 
    
    
    if(order.razorpayOrderId) {
        
        return {
            
            orderId : order.orderId,
            razorpayOrderId : order.razorpayOrderId ,
            amount : Math.round(order.finalAmount * 100),
            currency : "INR",
            keyId : process.env.RAZORPAY_KEY_ID,
            paymentExpiresAt : order.paymentExpiresAt
            
        };
        
    }
    
    
    
    
      const amountPaise = Math.round(order.finalAmount * 100);

    if (
        !Number.isSafeInteger(amountPaise) ||
        amountPaise <= 0 ||
        Math.abs(order.finalAmount * 100 - amountPaise) > 0.000001
    ) {
        throw new ValidationError({
            amount: "Invalid payment amount."
        });
    }

    
    // create order on razorpay server
    
    
    const razorpayOrder = await razorpay.orders.create({
        
        amount : amountPaise,
        currency :"INR",
        receipt : order.orderId,
        notes : {naadanBoxOrderId: order.orderId}
        
        
    });
    
        if (
        !razorpayOrder ||
        typeof razorpayOrder.id !== "string" ||
        !razorpayOrder.id.trim()
    ) {
        throw new Error("Unable to create Razorpay order.");
    }

    
    const updatedOrder = await Order.findOneAndUpdate(
        {
        _id: order._id ,
        paymentStatus :"Pending",
        orderStatus : "Pending Payment",
        paymentExpiresAt : {$gt : new Date()},
        razorpayOrderId : null
           
    },
    
    
    
    {
        
        $set :{ razorpayOrderId : razorpayOrder.id}
        
        
    }, 
    
    
    { new : true , runValidators : true}




);


if(!updatedOrder) {
    
    const latestOrder = await Order.findById(order._id)
    .select("razorpayOrderId paymentStatus orderStatus paymentExpiresAt")
    .lean();
    
    
    
     if (
            latestOrder &&
            latestOrder.razorpayOrderId &&
            latestOrder.paymentStatus === "Pending" &&
            latestOrder.orderStatus === "Pending Payment" &&
            latestOrder.paymentExpiresAt > new Date()
        ) {
            return {
                orderId: order.orderId,
                razorpayOrderId: latestOrder.razorpayOrderId,
                amount: amountPaise,
                currency: "INR",
                keyId: process.env.RAZORPAY_KEY_ID,
                paymentExpiresAt: latestOrder.paymentExpiresAt
            };
        }
        
        
        throw new ValidationError ({payment : "Unable to prepare your payment. Please try again."} );
   
    
}



return {
    
    orderId : updatedOrder.orderId ,
    razorpayOrderId : updatedOrder.razorpayOrderId ,
    amount : amountPaise ,
    currency : "INR",
    keyId : process.env.RAZORPAY_KEY_ID,
    paymentExpiresAt : updatedOrder.paymentExpiresAt
    
};
  
    
};




const verifyRazorpayPaymentSignatureService = (razorpayOrderId , razorpayPaymentId ,razorpaySignature) => {
    
    
       if (
        typeof razorpayOrderId !== "string" ||
        !/^order_[A-Za-z0-9]+$/.test(razorpayOrderId)
    ) {
        throw new ValidationError({
            payment: "Invalid Razorpay order information."
        });
    }
    
    
    
    
        if (
        typeof razorpayPaymentId !== "string" ||
        !/^pay_[A-Za-z0-9]+$/.test(razorpayPaymentId)
    ) {
        throw new ValidationError({
            payment: "Invalid Razorpay payment information."
        
        });
    }
    
    
    
    
    
     if (
        typeof razorpaySignature !== "string" ||
        !/^[a-fA-F0-9]{64}$/.test(razorpaySignature)
    ) {
        throw new ValidationError({
            payment: "Invalid payment signature."
        });
    }
    
    
    
   const razorpaySecret = process.env.RAZORPAY_KEY_SECRET;
   
   if(!razorpaySecret) {
     throw new Error("Razorpay secret key is missing.");
    
    
   }
   
   
   
   // generate signature using HMAC SHA 256
   
   const expectedSignature = crypto.createHmac("sha256" ,razorpaySecret)
                         .update(`${razorpayOrderId}|${razorpayPaymentId}`)
                         .digest("hex");
   


                         // convert sig to buffers
                         
  const expectedBuffer = Buffer.from(expectedSignature ,"hex");
  const ReceivedBuffer = Buffer.from(razorpaySignature, "hex");
  
  
  const isSignatureValid = expectedBuffer.length === ReceivedBuffer.length &&
  
  crypto.timingSafeEqual(expectedBuffer , ReceivedBuffer);
  
  
     if (!isSignatureValid) {
        throw new ValidationError({
            payment: "Payment verification failed. Invalid signature."
        });
    }
    
    return true ;
        
};




const processRazorpaySuccessfulPaymentService = async(orderId , razorpayPayment , session) => {
    
    const currentOrder = await Order.findById(orderId).session(session);
    
    if(!currentOrder) {
        throw new ValidationError({order : "Order not found during payment verification."});
    }
    
    
      // Validate the payment received from Razorpay.
    const expectedAmountPaise = Math.round(currentOrder.finalAmount * 100);
    
    
        if (
        !razorpayPayment ||
        razorpayPayment.order_id !== currentOrder.razorpayOrderId ||
        razorpayPayment.amount !== expectedAmountPaise ||
        razorpayPayment.currency !== "INR" ||
        razorpayPayment.status !== "captured" ||
        typeof razorpayPayment.id !== "string" ||
        !Number.isInteger(razorpayPayment.created_at)
    ) {
        throw new ValidationError({
            payment: "Payment details could not be verified."
        });
    }
    
    
        // Handle repeated payment notifications safely.

        if(currentOrder.paymentStatus === "Paid") {
            if(currentOrder.razorpayPaymentId === razorpayPayment.id) {
                return currentOrder ;
                
            }
            
            
            throw new ValidationError({payment : "This order has already been paid."});
        }
        
        
        
    if (
        currentOrder.paymentStatus !== "Pending" ||
        currentOrder.orderStatus !== "Pending Payment"
    ) {
        throw new ValidationError({
            payment: "This order is no longer eligible for payment."
        });
    }

    
        // Check when Razorpay actually created the payment.
        
        const paymentCreatedAt = new Date(razorpayPayment.created_at * 1000);

    
      if (
        !currentOrder.paymentExpiresAt ||
        paymentCreatedAt > currentOrder.paymentExpiresAt
    ) {
        throw new ValidationError({
            payment: "Payment was created after the payment session expired."
        });
    }
    
    
    const orderItems  = await OrderItem.find({orderId : currentOrder._id})
    .select("cartItemId variantId quantity appliedOfferId productName variantName originalPrice price offerDiscount couponDiscount itemTotal")
    .session(session)
    .lean();
    
    
     if (orderItems.length === 0) {
        throw new ValidationError({
            order: "Order items were not found."
        });
    }
    
    
    
    
      const offerUsages = await OfferUsage.find({
        orderId: currentOrder._id,
        status: "RESERVED"
    }).session(session);
    
    
    
    
     const appliedOfferIds = [
        ...new Set(
            orderItems
                .filter(item => item.appliedOfferId)
                .map(item => item.appliedOfferId.toString())
        )
    ];
    
    const reservedOfferIds = new Set(offerUsages.map(usage => usage.offerId.toString()));
    
    
    const missingOfferUsage = appliedOfferIds.some(
    offerId => !reservedOfferIds.has(offerId)
);

  if (missingOfferUsage) {
        throw new Error("Reserved offer usage is missing for this order.");
    }

    
    
    
    // mark the order as paid
    
    
    
       const updatedOrder = await Order.findOneAndUpdate(
        {
            _id: currentOrder._id,
            paymentStatus: "Pending",
            orderStatus: "Pending Payment",
            razorpayOrderId: currentOrder.razorpayOrderId
        },
        {
            $set: {
                paymentStatus: "Paid",
                orderStatus: "Placed",
                razorpayPaymentId: razorpayPayment.id,
                paymentCompletedAt: new Date()
            },
            $push: {
                statusHistory: {
                    status: "Placed"
                }
            }
        },
        {
            new: true,
            runValidators: true,
            session
        }
    );
    
    
    
    if (!updatedOrder) {
        throw new ValidationError({
            payment: "Unable to update the order payment status."
        });
    }

    
    
      for (const offerUsage of offerUsages) {
        await consumeOfferUsageService(offerUsage._id.toString(), session);
    }
    
    
    
    
    // Remove the purchased items from the cart.
    const purchasedCartItems = orderItems
        .filter(item => item.cartItemId)
        .map(item => ({
            _id: item.cartItemId,
            userId: currentOrder.userId,
            variantId: item.variantId,
            quantity: item.quantity
        }));

    if (purchasedCartItems.length > 0) {
        await Cart.deleteMany(
            { $or: purchasedCartItems },
            { session }
        );
    }

    
    // create invoice after success payment 
    await createInvoiceService({order : updatedOrder , orderItems , session});
    
    return updatedOrder;
    
    
    
    
    
    
    
    
    
    
}






const verifyRazorpayPaymentService = async(data, userId) => {
    if(!data || typeof data !== "object" || Array.isArray(data)) {
        throw new ValidationError({payment : "Invalid payment verification request."});
    }
    
    
    const allowedFields = ["razorpay_order_id" , "razorpay_payment_id","razorpay_signature"];
    
    const unexpectedFields = Object.keys(data).filter(field => !allowedFields.includes(field));
    
    if(unexpectedFields.length > 0) {
        throw new ValidationError({payment  : "Unexpected Fields found in payment request."});
    }
    
    
    const {razorpay_order_id , razorpay_payment_id, razorpay_signature} = data;
    
    
    
       if (
        typeof userId !== "string" ||
        !mongoose.Types.ObjectId.isValid(userId) ||
        !/^[a-fA-F0-9]{24}$/.test(userId)
    ) {
        throw new ValidationError({
            user: "Invalid user information."
        });
    }
    
    
    verifyRazorpayPaymentSignatureService(razorpay_order_id , razorpay_payment_id , razorpay_signature);
    
    const order = await Order.findOne({
        userId , razorpayOrderId : razorpay_order_id,
        paymentMethod : "Razorpay"
    })
    .select("_id orderId userId finalAmount paymentStatus orderStatus paymentExpiresAt razorpayOrderId razorpayPaymentId")
    .lean();
    
    if(!order) {
        
        throw new ValidationError({order : "Matching payment order was not found"})
        
    }
    
    
    
    if(order.paymentStatus === "Paid") {
        
        if(order.razorpayPaymentId === razorpay_payment_id) {
            
            return { orderId : order.orderId , paymentStatus :"Paid"};
        }
        
        throw new ValidationError({payment : "This order has already been paid."});   
        
    }
    
    
    
    if(order.paymentStatus !== "Pending"  || order.orderStatus !== "Pending Payment") {
        throw new ValidationError({payment : "This order is not eligible for payment verification"})
        
    }
    
    

    
    
    const razorpayPayment = await razorpay.payments.fetch(razorpay_payment_id);
    
    if(!razorpayPayment) {
        throw new ValidationError({payment :"Unable to verify payment with Razorpay."});
    }
    
    
    
    //convert the saved amount to paise
    const expectedAmountPaise = Math.round(order.finalAmount * 100);
    
    
      if (
        razorpayPayment.id !== razorpay_payment_id ||
        razorpayPayment.order_id !== razorpay_order_id ||
        razorpayPayment.amount !== expectedAmountPaise ||
        razorpayPayment.currency !== "INR" ||
        razorpayPayment.status !== "captured"
    ) {
        throw new ValidationError({
            payment: "Payment details could not be verified."
        });
    }
    
    
    
    
    
// Start the transaction.

const session = await mongoose.startSession();

try {

    let verifiedOrder;

    await session.withTransaction(async () => {

        verifiedOrder = await processRazorpaySuccessfulPaymentService(
            order._id,
            razorpayPayment,
            session
        );

    });

    return {
        orderId: verifiedOrder.orderId,
        paymentStatus: verifiedOrder.paymentStatus
    };

} finally {

    await session.endSession();

}

}

const getMyOrdersService = async (userId, page = 1, limit = 10) => {

    // Validate user ID
    if (
        typeof userId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(userId) ||
        !mongoose.isValidObjectId(userId)
    ) {
        throw new ValidationError({
            user: "Invalid user information"
        });
    }


    // Validate pagination values
    if (
        (typeof page !== "string" && typeof page !== "number") ||
        (typeof limit !== "string" && typeof limit !== "number")
    ) {
        throw new ValidationError({
            pagination: "Invalid pagination values."
        });
    }


    if (
        (typeof page === "string" && !/^[1-9]\d*$/.test(page)) ||
        (typeof limit === "string" && !/^[1-9]\d*$/.test(limit))
    ) {
        throw new ValidationError({
            pagination: "Page and limit must be positive whole numbers."
        });
    }


    const currentPage = Number(page);
    const pageSize = Number(limit);


    if (!Number.isSafeInteger(currentPage) || currentPage < 1) {
        throw new ValidationError({
            page: "Invalid page number."
        });
    }


    if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 20) {
        throw new ValidationError({
            limit: "Limit must be between 1 and 20."
        });
    }


    const skip = (currentPage - 1) * pageSize;


    if (!Number.isSafeInteger(skip)) {
        throw new ValidationError({
            page: "Invalid page number."
        });
    }


    const userObjectId = new mongoose.Types.ObjectId(userId);


    // Fetch customer orders and total count
    const [orders, totalOrders] = await Promise.all([

        Order.find({ userId: userObjectId })
            .select("orderId createdAt orderStatus paymentMethod paymentStatus finalAmount")
            .sort({ createdAt: -1, _id: -1 })
            .skip(skip)
            .limit(pageSize)
            .lean(),

        Order.countDocuments({ userId: userObjectId })

    ]);


    const orderIds = orders.map(order => order._id);


    // Fetch order items
    const orderItems = orderIds.length > 0
        ? await OrderItem.find({
            orderId: { $in: orderIds }
        })
            .select("orderId productId productName variantName price quantity itemTotal itemStatus returnStatus")
            .populate({
                path: "productId",
                select: "images"
            })
            .sort({ createdAt: 1, _id: 1 })
            .lean()
        : [];


    // Fetch return requests for these orders
    const returnRequests = orderIds.length > 0
        ? await ReturnRequest.find({
            orderId: { $in: orderIds },
            userId: userObjectId
        })
            .select("orderId items status rejectionReason requestedAt reviewedAt")
            .lean()
        : [];


    // Attach order items and return request to each order
    const ordersWithItems = orders.map(order => {

        const items = orderItems
            .filter(item => item.orderId.toString() === order._id.toString())
            .map(item => {

                const firstImage = item.productId?.images?.[0];

                const imageUrl = typeof firstImage === "string"
                    ? firstImage
                    : firstImage?.url || null;

                return {
                    ...item,
                    productId: item.productId?._id || item.productId,
                    imageUrl
                };

            });


        // Find the return request belonging to this order
     const orderReturnRequests = returnRequests.filter(
    request => request.orderId.toString() === order._id.toString()
);


       return {
    ...order,
    orderItems: items,
    returnRequests: orderReturnRequests
};

    });


    const totalPages = Math.ceil(totalOrders / pageSize);


    return {
        orders: ordersWithItems,
        totalOrders,
        currentPage,
        pageSize,
        totalPages,
        hasNextPage: currentPage < totalPages,
        hasPreviousPage: currentPage > 1
    };

};




    
    
    
    const getOrderSuccessService = async(orderId , userId) => {
        
        
       if(typeof orderId !== "string" || !/^NB[A-F0-9]{16}$/.test(orderId)) {
    throw new ValidationError({order : "Invalid order ID"});
}
         if (
        typeof userId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(userId) ||
        !mongoose.Types.ObjectId.isValid(userId)
    ) {
        throw new ValidationError({
            user: "Invalid user information."
        });
    }
    
    
    
    const order = await Order.findOne({ orderId, userId}).select( "orderId createdAt orderStatus subtotal productDiscount couponDiscount totalDiscount shippingCharge finalAmount paymentMethod paymentStatus address expectedDelivery").lean()
    
    
    if(!order) {
        throw new ValidationError({order : "Order not found"});
    }
    
    
    const orderItems = await OrderItem.find({orderId : order._id}).select("productName variantName price quantity itemTotal")
                       .sort({createdAt : -1 , _id: 1}).lean();
                       
                       
                       return { order , orderItems}
    
    
        
    }
    
    
    
    const getOrderDetailsService = async(orderId , userId) => {
        
        if(typeof orderId !=="string" || !/^NB[A-F0-9]{16}$/.test(orderId) ){
            throw new ValidationError({order : "Invalid order ID"});
        }
        
        
        
        if (
        typeof userId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(userId) ||
        !mongoose.Types.ObjectId.isValid(userId)
    ) {
        throw new ValidationError({
            user: "Invalid user information."
        });
    }
    
    
    const order = await Order.findOne({orderId,userId}).select("orderId createdAt orderStatus subtotal productDiscount couponDiscount totalDiscount shippingCharge finalAmount paymentMethod paymentStatus address expectedDelivery returnStatus")
                    .sort({createdAt :1 , _id: 1})  .lean()
                    
                    if(!order) {
                        throw new ValidationError({order : "Order not found"});
                    }
                    
                    
                    // Only pending Razorpay orders can access the payment failure page.
    
                    
                    
                    
                    const orderItems = await OrderItem.find({orderId : order._id}).select( "productName variantName price quantity itemTotal itemStatus cancellationReason returnStatus returnReason")
                                         .sort({createdAt :1 , _id:1}).lean();
                                         
        
       if(!orderItems || orderItems.length === 0) {
        throw new ValidationError({order : "Order not found"});
       }     
       
      
       
       const invoice = await Invoice.exists({orderId: order._id,userId });

const invoiceAvailable = Boolean(invoice);

return { order, orderItems, invoiceAvailable };
                    
    
    };
    
    
    
    
    const getOrderFailureService = async (orderId, userId) => {

    if (
        typeof orderId !== "string" ||
        !/^NB[A-F0-9]{16}$/.test(orderId)
    ) {
        throw new ValidationError({
            order: "Invalid order ID."
        });
    }

    if (
        typeof userId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(userId) ||
        !mongoose.Types.ObjectId.isValid(userId)
    ) {
        throw new ValidationError({
            user: "Invalid user information."
        });
    }

    const order = await Order.findOne({
        orderId,
        userId,
        paymentMethod: "Razorpay"
    })
    .select("orderId createdAt orderStatus subtotal productDiscount couponDiscount totalDiscount shippingCharge finalAmount paymentMethod paymentStatus address expectedDelivery paymentExpiresAt")
    .lean();

    if (!order) {
        throw new ValidationError({
            order: "Order not found."
        });
    }

    if (
        order.paymentStatus !== "Pending" ||
        order.orderStatus !== "Pending Payment"
    ) {
        throw new ValidationError({
            payment: "This order is not eligible for payment retry."
        });
    }

    const orderItems = await OrderItem.find({
        orderId: order._id
    })
    .select("productName variantName price quantity itemTotal")
    .sort({ createdAt: 1, _id: 1 })
    .lean();

    if (!orderItems || orderItems.length === 0) {
        throw new ValidationError({
            order: "Order items were not found."
        });
    }

    return {
        order,
        orderItems
    };
};
    
    
    
    
    
    
    
    
    
    
  
const restoreOrderItemStockService = async (orderItem, session) => {

    if (
        !session ||
        typeof session.inTransaction !== "function" ||
        !session.inTransaction() ||
        !orderItem ||
        !mongoose.Types.ObjectId.isValid(orderItem.variantId) ||
        !Array.isArray(orderItem.stockAllocations) ||
        orderItem.stockAllocations.length === 0
    ) {
        throw new ValidationError({
            inventory: "Invalid stock restoration request."
        });
    }

    if (!Number.isSafeInteger(orderItem.quantity) || orderItem.quantity <= 0) {
        throw new ValidationError({
            inventory: "Invalid order item quantity."
        });
    }

    let totalAllocatedQuantity = 0;

    const allocatedBatchIds = new Set();

    for (const allocation of orderItem.stockAllocations) {

        if (
            !allocation.batchId ||
            !mongoose.Types.ObjectId.isValid(allocation.batchId) ||
            !Number.isSafeInteger(allocation.allocatedQuantity) ||
            allocation.allocatedQuantity <= 0
        ) {
            throw new ValidationError({
                inventory: "Invalid stock allocation data."
            });
        }

        const batchId = String(allocation.batchId);

        if (allocatedBatchIds.has(batchId)) {
            throw new ValidationError({
                inventory: "Duplicate inventory batch found during restoration."
            });
        }

        allocatedBatchIds.add(batchId);

        totalAllocatedQuantity += allocation.allocatedQuantity;

        if (!Number.isSafeInteger(totalAllocatedQuantity)) {
            throw new ValidationError({
                inventory: "Invalid total allocated quantity."
            });
        }
    }

    if (totalAllocatedQuantity !== orderItem.quantity) {
        throw new ValidationError({
            inventory: "Stock allocation does not match the ordered quantity."
        });
    }

    for (const allocation of orderItem.stockAllocations) {

        const restoredBatch = await InventoryBatch.findOneAndUpdate(
            {
                _id: allocation.batchId,
                variantId: orderItem.variantId,
                quantity: {
                    $lte: 1000000 - allocation.allocatedQuantity
                }
            },

            {
                $inc: {
                    quantity: allocation.allocatedQuantity
                }
            },

            {
                new: true,
                session
            }
        );

        if (!restoredBatch) {
            throw new ValidationError({
                inventory: "Original inventory batch could not be safely restored. Please contact support."
            });
        }
    }

    return true;
};

    
    



const expirePendingRazorpayOrdersService = async () => {

    const now = new Date();

    // Find expired Razorpay orders.
    const expiredOrders = await Order.find({
        paymentMethod: "Razorpay",
        paymentStatus: "Pending",
        orderStatus: "Pending Payment",
        paymentExpiresAt: { $lte: now }
    })
        .select("_id")
        .limit(100)
        .lean();

    let expiredCount = 0;

    for (const expiredOrder of expiredOrders) {

        const session = await mongoose.startSession();

        try {

            await session.withTransaction(async () => {

                const order = await Order.findOneAndUpdate(
                    {
                        _id: expiredOrder._id,
                        paymentMethod: "Razorpay",
                        paymentStatus: "Pending",
                        orderStatus: "Pending Payment",
                        paymentExpiresAt: { $lte: now }
                    },
                    {
                        $set: {
                            paymentStatus: "Failed",
                            orderStatus: "Cancelled"
                        },
                        $push: {
                            statusHistory: {
                                status: "Cancelled",
                                updatedAt: now
                            }
                        }
                    },
                    {
                        new: true,
                        session,
                        runValidators: true
                    }
                );

                // Another process may have already completed or expired it.
                if (!order) {
                    return;
                }

                // Restore the originally allocated inventory.
                const orderItems = await OrderItem.find({
                    orderId: order._id
                }).session(session);

                if (!orderItems || orderItems.length === 0) {
                    throw new ValidationError({
                        order: "No order items found during payment expiry."
                    });
                }

                for (const item of orderItems) {
                    await restoreOrderItemStockService(item, session);
                }

                // Release reserved offer usage.
                const reservedOffers = await OfferUsage.find({
                    orderId: order._id,
                    status: "RESERVED"
                }).session(session);

                for (const offerUsage of reservedOffers) {
                    await releaseOfferUsageService(
                        offerUsage._id.toString(),
                        session
                    );
                }

                expiredCount++;

            });

        } finally {
            await session.endSession();
        }
    }

    return {
        expiredCount
    };
};










const cancelOrderItemsService = async(orderId, userId, itemId = null , cancellationReason = null , isAdmin = false) => {
    
    if (
        typeof orderId !== "string" ||
        !/^NB[A-F0-9]{16}$/.test(orderId)
    ) {
        throw new ValidationError({
            order: "Invalid order ID."
        });
    }
    
    
    
    if (typeof isAdmin !== "boolean") {
    throw new ValidationError({
        user: "Invalid cancellation request."
    });
}

if (!isAdmin && (
    typeof userId !== "string" ||
    !/^[a-fA-F0-9]{24}$/.test(userId) ||
    !mongoose.Types.ObjectId.isValid(userId)
)) {
    throw new ValidationError({
        user: "Invalid user information."
    });
}
    
    
     if (
        itemId !== null &&
        (
            typeof itemId !== "string" ||
            !/^[a-fA-F0-9]{24}$/.test(itemId) ||
            !mongoose.Types.ObjectId.isValid(itemId)
        )
    ) {
        throw new ValidationError({
            item: "Invalid order item ID."
        });
    }
    
    
    
    if(cancellationReason !== null && cancellationReason !== undefined && 
        typeof cancellationReason !== "string"
    ) {
        throw new ValidationError({
            cancellationReason : "Invalid cancellation reason"
        });
        
    }
    
    
    cancellationReason = cancellationReason?.trim() || null;
    
    
      if (
        cancellationReason &&
        (
            cancellationReason.length > 500 ||
            /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(cancellationReason)
        )
    ) {
        throw new ValidationError({
            cancellationReason: "Cancellation reason cannot exceed 500 characters or contain invalid characters."
        });
    }
    
    
    const session = await mongoose.startSession();
    
    try {
        
        let cancellationResult ;
        
        
        await session.withTransaction(async ()=> {
            
            
            const orderQuery = isAdmin ? {orderId} : {orderId, userId};
            
             const order = await Order.findOne(orderQuery).session(session);            
            
            if(!order) {
                throw new ValidationError({order  : "Order not found."})
    
            }
    
            if(!["Placed","Processing"].includes(order.orderStatus)) {
                throw new ValidationError ({order : "This order can no longer be cancelled."});
                
            }
            
    
            
            
            const originalFinalAmountPaise = Math.round(order.finalAmount * 100);
            
    
if (
    !Number.isFinite(order.finalAmount) ||
    order.finalAmount < 0 ||
    !Number.isSafeInteger(originalFinalAmountPaise) ||
    Math.abs(order.finalAmount * 100 - originalFinalAmountPaise) > 0.000001
) {
    throw new ValidationError({
        amount: "Invalid original order amount."
    });
}


            
            
            
            
    const orderFilter = {
    _id: order._id,
    orderStatus: {$in: ["Placed", "Processing"]}
};

if (!isAdmin) {
    orderFilter.userId = userId;
}

const updatedOrder = await Order.findOneAndUpdate(
    orderFilter,
    {$set: {updatedAt: new Date()}},
    {new: true, session}
);

if (!updatedOrder) {
    throw new ValidationError({
        order: "Order status changed. Please refresh and try again."
    });
}
    
    
            const orderItems = await OrderItem.find({orderId : order._id}).session(session);
    
            if(!orderItems || orderItems.length === 0) {
                throw new ValidationError ({order : "No order items found."});
            }
    
    
const itemsToCancel = itemId
    ? orderItems.filter(item => item._id.toString() === itemId.toLowerCase())
    : orderItems.filter(item => item.itemStatus !== "Cancelled");    
    
            
            if(itemsToCancel.length === 0) { 
                throw new ValidationError({item : "Order item not found."});
        
            }
            
            
            const ineligibleItem = itemsToCancel.find(
    item => !["Placed", "Processing"].includes(item.itemStatus)
);


if (ineligibleItem) {
    throw new ValidationError({
        item: "One or more order items cannot be cancelled."
    });
}
    
            let cancelledItemsCount = 0;
    
    
            for(const item of itemsToCancel) {
        
        
                const cancelledItem = await OrderItem.findOneAndUpdate (
                    {
                        _id : item._id ,
                        orderId : order._id,
                        itemStatus : { $in : ["Placed", "Processing"]}
                
                    },
                    { $set : {
                
                        itemStatus : "Cancelled" ,
                        cancellationReason
                
                    }}, 
                    { new : false, session}
            
            
                ).lean();
        
        
               if (!cancelledItem) {
    throw new ValidationError({
        item: "One or more order items cannot be cancelled. Please refresh and try again."
    });
}


                await restoreOrderItemStockService(cancelledItem , session);
                
                cancelledItemsCount++;
        
            }
            
            
            if(cancelledItemsCount === 0 && itemId) {
                throw new ValidationError({
                    item: "This order item cannot be cancelled."
                });
            }
            
        
            
const remainingItems = await OrderItem.find({
    orderId: order._id,
    itemStatus: {$ne: "Cancelled"}
})
.select("originalPrice offerDiscount itemTotal quantity couponDiscount")
.session(session)
.lean();

let subtotalInPaise = 0;
let productDiscountInPaise = 0;
let discountedSubtotalInPaise = 0;
let couponDiscountInPaise = 0;




for (const item of remainingItems) {

     if (
        !Number.isFinite(item.originalPrice) ||
        item.originalPrice <= 0 ||
        !Number.isFinite(item.offerDiscount) ||
        item.offerDiscount < 0 ||
        !Number.isSafeInteger(item.quantity) ||
        item.quantity <= 0 ||
        !Number.isFinite(item.itemTotal) ||
        item.itemTotal <= 0 || 
        !Number.isFinite(item.couponDiscount) || item.couponDiscount < 0 
    ) {
        throw new ValidationError({
            amount: "Invalid remaining order item amount."
        });
    }

    const originalPricePaise = Math.round(item.originalPrice * 100);
    
    const discountPaise = Math.round(item.offerDiscount * 100);
    
    
    const itemTotalInPaise = Math.round(item.itemTotal * 100);
    
    const itemCouponDiscountPaise = Math.round(item.couponDiscount * 100);

  if (
    !Number.isSafeInteger(originalPricePaise) ||
    !Number.isSafeInteger(discountPaise) ||
    !Number.isSafeInteger(itemTotalInPaise) ||
    !Number.isSafeInteger(itemCouponDiscountPaise) ||
   Math.abs(item.couponDiscount * 100 - itemCouponDiscountPaise) > 0.000001 ||
    Math.abs(item.originalPrice * 100 - originalPricePaise) > 0.000001 ||
    Math.abs(item.offerDiscount * 100 - discountPaise) > 0.000001 ||
    Math.abs(item.itemTotal * 100 - itemTotalInPaise) > 0.000001
) {
        throw new ValidationError({
            amount: "Invalid remaining order item amount."
        });
    }
    
    
    const originalItemTotalPaise = originalPricePaise * item.quantity;
    
    const itemDiscountPaise = discountPaise * item.quantity;
    
    
    
    
    
if (
    !Number.isSafeInteger(originalItemTotalPaise) ||
    !Number.isSafeInteger(itemDiscountPaise) ||
    !Number.isSafeInteger(itemCouponDiscountPaise) ||
    originalItemTotalPaise -
        itemDiscountPaise -
        itemCouponDiscountPaise !== itemTotalInPaise
) {
        throw new ValidationError({
            amount: "Remaining order item calculation is inconsistent."
        });
    }

    
    

    subtotalInPaise += originalItemTotalPaise;
    
    productDiscountInPaise += itemDiscountPaise;
    
    discountedSubtotalInPaise += itemTotalInPaise;
    
    couponDiscountInPaise += itemCouponDiscountPaise;
    

     if (
        !Number.isSafeInteger(subtotalInPaise) ||
        !Number.isSafeInteger(productDiscountInPaise) ||
        !Number.isSafeInteger(discountedSubtotalInPaise)
    ) {
        throw new ValidationError({
            amount: "Order subtotal is outside the allowed range."
        });
    }
}

const totalDiscountInPaise = productDiscountInPaise + couponDiscountInPaise;

const shippingChargeInPaise = subtotalInPaise === 0? 0    : subtotalInPaise >= 50000 ? 0  : 5000;

const finalAmountInPaise =
    subtotalInPaise + shippingChargeInPaise - totalDiscountInPaise;

if (
    !Number.isSafeInteger(finalAmountInPaise) ||   finalAmountInPaise < 0 || !Number.isSafeInteger(totalDiscountInPaise) || 
    subtotalInPaise - productDiscountInPaise -  couponDiscountInPaise !== discountedSubtotalInPaise ) {
        
    throw new ValidationError({
        amount: "Invalid final order amount."
    });
}



const refundAmountPaise =
    originalFinalAmountPaise - finalAmountInPaise;

const isPrepaidOrder = ["Razorpay", "WALLET"].includes(
    order.paymentMethod
);

if (
    refundAmountPaise < 0 ||
    !Number.isSafeInteger(refundAmountPaise)
) {
    throw new ValidationError({
        amount: "Invalid cancellation refund amount."
    });
}

if (
    isPrepaidOrder &&
    refundAmountPaise > 0 &&
    order.paymentStatus !== "Paid"
) {
    throw new ValidationError({
        payment: "This order is not eligible for a refund."
    });
}




const finalOrderStatus = remainingItems.length === 0
    ? "Cancelled"
    : order.orderStatus;

const orderUpdate = {
    $set: {
        subtotal: subtotalInPaise / 100,
        productDiscount: productDiscountInPaise / 100,
        couponDiscount: couponDiscountInPaise / 100,
        totalDiscount: totalDiscountInPaise / 100,
        shippingCharge: shippingChargeInPaise / 100,
        finalAmount: finalAmountInPaise / 100,
        orderStatus: finalOrderStatus,

        ...(finalOrderStatus === "Cancelled" &&
            isPrepaidOrder &&
            refundAmountPaise > 0
                ? { paymentStatus: "Refunded" }
                : {})
    }
};



if (finalOrderStatus === "Cancelled") {
    orderUpdate.$push = {
        statusHistory: {
            status: "Cancelled",
            updatedAt: new Date()
        }
    };
}

const recalculatedOrder = await Order.findOneAndUpdate(
    {
        _id: order._id,
        orderStatus: {$in: ["Placed", "Processing"]}
    },
    orderUpdate,
    {
        new: true,
        session,
        runValidators: true
    }
);

if (!recalculatedOrder) {
    throw new ValidationError({
        order: "Order status changed. Please refresh and try again."
    });
}

const remainingFinalAmountPaise = Math.round(recalculatedOrder.finalAmount * 100);

      


if (
    !Number.isFinite(recalculatedOrder.finalAmount) ||
    recalculatedOrder.finalAmount < 0 ||
    !Number.isSafeInteger(remainingFinalAmountPaise) ||
    Math.abs(
        recalculatedOrder.finalAmount * 100 -
        remainingFinalAmountPaise
    ) > 0.000001
) {
    throw new ValidationError({
        amount: "Invalid remaining order amount."
    });
}


if (remainingFinalAmountPaise > originalFinalAmountPaise) {
    throw new ValidationError({
        amount: "The remaining order amount exceeds the original paid amount. Cancellation requires payment adjustment."
    });
}


if (remainingFinalAmountPaise !== finalAmountInPaise) {
    throw new ValidationError({
        amount: "Order amount changed unexpectedly during cancellation."
    });
}


if (isPrepaidOrder && refundAmountPaise > 0) {

    if (order.paymentStatus !== "Paid") {
        throw new ValidationError({
            payment: "This order is not eligible for a refund."
        });
    }

    const cancellationItemIds = itemsToCancel
        .map(item => item._id.toString())
        .sort()
        .join(":");

    const cancellationIdempotencyKey = `CANCELLATION_REFUND:${order._id}:${crypto
        .createHash("sha256")
        .update(cancellationItemIds)
        .digest("hex")}`;

    await creditWalletService({
        userId: String(order.userId),
        amountPaise: refundAmountPaise,
        source: "CANCELLATION_REFUND",
        referenceId: order._id,
        idempotencyKey: cancellationIdempotencyKey,
        description: `Cancellation refund for order ${order.orderId}`
    }, session);
}

    



            
          cancellationResult = {
   orderStatus: recalculatedOrder.orderStatus,
subtotal: recalculatedOrder.subtotal,
productDiscount: recalculatedOrder.productDiscount,
couponDiscount: recalculatedOrder.couponDiscount,
totalDiscount: recalculatedOrder.totalDiscount,
shippingCharge: recalculatedOrder.shippingCharge,
finalAmount: recalculatedOrder.finalAmount
};
        
        }); 
            
        return cancellationResult;
        
    
    } finally {
        
        await session.endSession();
    }
    
    
        
    };

    
    
    
    
 
module.exports = {validatePlaceOrderData, placeOrderService,getMyOrdersService,getOrderSuccessService , getOrderDetailsService, cancelOrderItemsService ,createRazorpayPendingOrderService , createRazorpayGatewayOrderService, verifyRazorpayPaymentSignatureService, verifyRazorpayPaymentService, processRazorpaySuccessfulPaymentService
    
     , expirePendingRazorpayOrdersService , getOrderFailureService
    
};
