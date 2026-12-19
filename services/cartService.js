const mongoose = require("mongoose");

const Cart = require("../models/cartModel");
const ProductVariant = require("../models/productVariantModel");
const Category = require("../models/categoryModel");
const ValidationError = require("../utils/validationError");
const {  getEligibleStockService } = require("./inventoryService");

const {  calculateCartOffersService} = require("./offerCalculationService");


const MAX_CART_QUANTITY = 10;        // Per variant
const MAX_CART_TOTAL_QUANTITY = 20;  // Entire cart
const MAX_CART_VARIANTS = 10;        // Distinct cart items






const validateCartItemInput = ({variantId,quantity}) => {
    
    
    const errors ={};
    
    if(typeof variantId !== "string" || !mongoose.Types.ObjectId.isValid(variantId)) {
        errors.variantId ="Please provide a valid product variant ID.";
    } 
    
    if(quantity === undefined || !Number.isSafeInteger(quantity) || quantity < 1) {
        
        errors.quantity ="Quantity must be a positive whole number.";
    } 
    else if (quantity > MAX_CART_QUANTITY ) {
        errors.quantity =  `Maximum quantity allowed is ${MAX_CART_QUANTITY}.`; 
    }
    
    if(Object.keys(errors).length > 0) {
        throw new ValidationError(errors);
    }
    
};





// GET TOTAL CART QUANTITY AND DISTINCT VARIANTS


const getCartSummary = async(userId, session = null) => {
    const summary = await Cart.aggregate([ {  $match : {userId :new mongoose.Types.ObjectId(userId)}},
        
        
        {$group :{  _id: null , totalQuantity :{$sum :"$quantity"}, totalVariants :{$sum :1}}}
        
     ]).session(session);
     
     return {totalQuantity : summary[0]?. totalQuantity || 0 ,
        
        totalVariants: summary[0] ?.totalVariants || 0
      };
     
     
}





const getActiveVariantForCart = async (variantId , session = null) => {
    
    const variant = await ProductVariant.findOne({_id: variantId, isActive:true})
    .populate({path:"productId", match :{isActive : true}, select :"_id name categoryId"}).session(session).lean();
    
    
    
    if(!variant  || !variant.productId) {
        
        throw new ValidationError({variantId :"This product is currently unavailable."});
        
    }
    
    
    const category = await Category.findOne({_id: variant.productId.categoryId, isActive: true})
    .select("_id").session(session).lean();
    
    
    if(!category) {
        
        throw new ValidationError({variantId: "This product is currently unavailable."});
    }
    
    return variant;
    
    
}






const getAvailableStock = async ( variantId, expectedDeliveryDate, session = null) => {

    const stockData = await getEligibleStockService(  variantId, expectedDeliveryDate,session
    );

    return stockData.totalEligibleStock;
};





const getLatestExpectedDeliveryDate = () => {

    const today = new Date();

    const latestDeliveryDate = new Date(Date.UTC(
        today.getUTCFullYear(),
        today.getUTCMonth(),
        today.getUTCDate()
    ));

    latestDeliveryDate.setUTCDate(
        latestDeliveryDate.getUTCDate() + 3
    );

    return latestDeliveryDate.toISOString().split("T")[0];
};


const addToCartService = async(userId, variantId, quantity = 1, session = null) => {


    validateCartItemInput ({variantId , quantity});
    
   await  getActiveVariantForCart(variantId, session);
   
   
   const expectedDeliveryDate = getLatestExpectedDeliveryDate();
   
   const availableStock = await getAvailableStock(variantId, expectedDeliveryDate,session);
   
   
   if(availableStock <=0) {
    throw new ValidationError({stock :" This product is currently out of stock."});
   }
   
   const existingCartItem = await Cart.findOne({userId,variantId}).session(session);
   
   
   const newQuantity = existingCartItem ? existingCartItem.quantity + quantity : quantity;
   
   
   
   if(newQuantity > MAX_CART_QUANTITY) {
    throw new ValidationError({  quantity : `you can add a maximum of ${MAX_CART_QUANTITY} units of this product.`});
    
    
   }

   
   if(newQuantity > availableStock) {
    throw new ValidationError({stock : ` Only ${availableStock} units are currently available` });
    
   }
   
   
    const cartSummary = await getCartSummary(userId,session);
    
    if(cartSummary.totalQuantity + quantity > MAX_CART_TOTAL_QUANTITY) {
        throw new ValidationError({cart : `Your cart can contain a maximum of ${MAX_CART_TOTAL_QUANTITY} units.`});
    }
    
    
    if(!existingCartItem && cartSummary.totalVariants  >= MAX_CART_VARIANTS) {
        throw new ValidationError({cart :`You can add a maximum of ${MAX_CART_VARIANTS} different product variants to your cart.`});
    }
    
    
    
    if(existingCartItem) {
        existingCartItem.quantity = newQuantity;
        
        await existingCartItem.save(session ? {session} : {});
        
        return existingCartItem;
    }
    
    
    const cartItem = new Cart({userId , variantId , quantity});
    
    
    await cartItem.save(session ? {session} : {});
    
    return cartItem;
   
   
   
}



const removeCartItemService = async (userId, cartItemId) => {
    
   if(typeof cartItemId !== "string" || !/^[a-fA-F0-9]{24}$/.test(cartItemId) ) {
     throw new ValidationError({cartItem :"Please provide a valid cart item ID"});
   }
   
   const deletedItem = await Cart.findOneAndDelete ({_id: cartItemId , userId});
   
   if(!deletedItem) {
    throw new ValidationError({cartItemId :"Cart item not found"});
   }
   
   
   return deletedItem;

};






const updateCartQuantityService = async (userId, cartItemId, quantity) => {

    if (
        typeof cartItemId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(cartItemId)
    ) {
        throw new ValidationError({
            cartItemId: "Please provide a valid cart item ID."
        });
    }

    
    
    if (
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        quantity > MAX_CART_QUANTITY
    ) {
        throw new ValidationError({
            quantity: `Quantity must be between 1 and ${MAX_CART_QUANTITY}.`
        });
    }



    const cartItem = await Cart.findOne({
        _id: cartItemId,
        userId
    });

    if (!cartItem) {
        throw new ValidationError({
            cartItemId: "Cart item not found."
        });
    }

    // CHECK PRODUCT, CATEGORY AND VARIANT STATUS
    
    await getActiveVariantForCart(
        cartItem.variantId.toString()
    );

  const expectedDeliveryDate = getLatestExpectedDeliveryDate();
  
  

const availableStock = await getAvailableStock(   cartItem.variantId.toString(), expectedDeliveryDate );

    if (availableStock < quantity) {
        throw new ValidationError({
            stock: `Only ${availableStock} units are currently available.`
        });
    }

    // GET CURRENT CART TOTALS
    const cartSummary = await getCartSummary(userId);
    
    

    // CALCULATE NEW TOTAL QUANTITY
    const newTotalQuantity =
        cartSummary.totalQuantity - cartItem.quantity + quantity;

    // CHECK MAXIMUM CART TOTAL
    if (newTotalQuantity > MAX_CART_TOTAL_QUANTITY) {
        throw new ValidationError({
            cart: `Your cart can contain a maximum of ${MAX_CART_TOTAL_QUANTITY} units.`
        });
    }

    // UPDATE QUANTITY
    cartItem.quantity = quantity;

    await cartItem.save();

    return cartItem;
};




const calculateCartTotals = (cartItems) => {
    
    const availableItems = cartItems.filter( item => item.isAvailable && Number.isSafeInteger(item.quantity) && item.quantity>0 && item.quantity <= item.availableStock);
    
    const subtotalPaise = availableItems.reduce((total,item) => total + item.originalItemTotalPaise, 0);
    
    const totalDiscountPaise = availableItems.reduce((total, item) => total + item.itemDiscountPaise,0);
    
      const totalPaise = subtotalPaise - totalDiscountPaise;
      
      
      
    if (
        !Number.isSafeInteger(subtotalPaise) ||
        !Number.isSafeInteger(totalDiscountPaise) ||
        !Number.isSafeInteger(totalPaise)
    ) {
        throw new ValidationError({
            cart: "Cart total exceeds the allowed price limit."
        });
    }
      
      
      return {
        subtotalPaise,
        totalDiscountPaise,
        totalPaise
    };
    
    
}


const getCartItemsService = async (userId, expectedDeliveryDate = getLatestExpectedDeliveryDate()) => {

    //  FETCH CART ITEMS
    const cartItems = await Cart.find({ userId })
        .populate({
            
            
            path: "variantId",
            match: { isActive: true },
            select: "variantName price minimumSellingPrice productId",
            
            
            
            populate: {
                path: "productId",
                match: { isActive: true },
                select: "name images categoryId",
                
                
                
                populate: {
                    path: "categoryId",
                    match: { isActive: true },
                    select: "name"
                }
            }
        })
        .sort({ createdAt: -1 })
        .lean();



        // CHECK AVAILABILITY
const updatedCartItems = [];


for (const item of cartItems) {

    let availableStock = 0;

    if (item.variantId) {
        availableStock = await getAvailableStock( item.variantId._id.toString(), expectedDeliveryDate );
    }

    const isAvailable = Boolean(item.variantId?.productId?.categoryId) &&  availableStock > 0;

    updatedCartItems.push({
        ...item,
        availableStock,
        isAvailable
    });
}

const cartItemsWithOffers =
    await calculateCartOffersService(updatedCartItems);
    
    const cartTotals = calculateCartTotals(cartItemsWithOffers);

return {cartItems : cartItemsWithOffers , cartTotals};


};






const validateCartForCheckoutService = async (userId , expectedDeliveryDate = getLatestExpectedDeliveryDate()) => {
    
const { cartItems, cartTotals } = await getCartItemsService(userId, expectedDeliveryDate);    
    
    if(!cartItems.length) {
        throw new ValidationError({cart : "Your cart is empty"});
    }
    
    if(cartItems.length > MAX_CART_VARIANTS) {
        throw new ValidationError({cart:`You can contain a maximum of ${MAX_CART_VARIANTS} different product variants.`});
    }
    
    
    const totalQuantity = cartItems.reduce((total, item ) => total + item.quantity, 0);
    
    
    if(totalQuantity > MAX_CART_TOTAL_QUANTITY) {
        throw new ValidationError({ cart :`Your cart can contain a maximum of ${MAX_CART_TOTAL_QUANTITY} units`});
    }
    
    
    
    
    
     const invalidQuantityItem = cartItems.find(
        (item) =>
            !Number.isSafeInteger(item.quantity) ||
            item.quantity < 1 ||
            item.quantity > MAX_CART_QUANTITY
    );

    if (invalidQuantityItem) {
        throw new ValidationError({
            quantity: `Each product must have a quantity between 1 and ${MAX_CART_QUANTITY}.`
        });
    }
    
    
    
    const unavailableItems = cartItems.filter((item ) => !item.isAvailable || item.quantity > item.availableStock);
    
    
    if(unavailableItems.length > 0) {
        throw new ValidationError({stock :" Some products in your cart are unavailable or have insufficient stock. Please update your cart"});
        
    }
    
    
    return  {cartItems , cartTotals};
    
}








module.exports = {
    addToCartService,
    removeCartItemService,
    updateCartQuantityService,
    getCartItemsService,
    validateCartForCheckoutService
};
