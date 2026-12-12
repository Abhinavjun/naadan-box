const mongoose = require("mongoose");

const Product = require("../models/productModel");
const ProductVariant = require("../models/productVariantModel");
const Category = require("../models/categoryModel");
const Offer = require("../models/offerModel");

const ValidationError = require("../utils/validationError");


const validateVariant = (variantId) => {
    
    if(typeof variantId !== "string" ||  !/^[a-fA-F0-9]{24}$/.test(variantId.trim()) || !mongoose.isValidObjectId(variantId.trim())) {
        
        throw new ValidationError({variantId :"Invalid product variant ID"});
        
    }
    
    return variantId.trim();
};

 // convert the rupees to paise;

const convertToPaise = (price, fieldName) => {
    if(typeof price !== "number" || !Number.isFinite(price) || price <=0) {
        throw new ValidationError({price : `Invalid ${fieldName} found`})
    };
    
    
    if(Math.round(price*100) !== price*100) {
        throw new ValidationError({price :`Invalid ${fieldName} precision findOneAndUpdate.`})
    }
    
    const priceInPaise = Math.round(price*100);
    
    if(!Number.isSafeInteger (priceInPaise)) {
        throw new ValidationError({price: `${fieldName} exceeds the allowed price limit`});
        
    }
    
    return priceInPaise;
    
    
}

// caluculte the discount in paise

const calculateDiscount = (offer, originalPricePaise, maximumAllowedDiscount) =>{
    
    
    
    
    
    if(!offer || typeof offer!== "object" || Array.isArray (offer)) {
        throw new ValidationError ({offer : "Invalid offer details found"});
    } 
    
    
    if(!Number.isSafeInteger(originalPricePaise) || originalPricePaise <=0) {
        throw new ValidationError({orginalPricePaise :"Invalid orginal price found"});
        
    }
    
    if(!Number.isSafeInteger(maximumAllowedDiscount) || maximumAllowedDiscount<0 || maximumAllowedDiscount > originalPricePaise) {
        throw new ValidationError ({maximumAllowedDiscount : "Invalid maximum discount found"});
        
    } 
    
    
    if(typeof offer.discountValue !== "number" || !Number.isFinite(offer.discountValue) || offer.discountValue<=0 ) {
        throw new ValidationError({discountValue : "Invalid discount value found"})
    }
    
    
  
    
    let discountAmount =0 ;
    if(offer.discountType === "PERCENTAGE") {
        
        
        if(offer.discountValue > 100 || Math.round(offer.discountValue * 100) !== offer.discountValue*100) {
            throw new ValidationError ({discountValue : "Invalid percentage discout found."});
        }
        
        
        
        discountAmount = Math.round(originalPricePaise * offer.discountValue/100);
        
    } else if (offer.discountType === "FIXED"){
                
        if(!Number.isSafeInteger(offer.discountValue)) {
            throw new ValidationError({discountValue : "Fixed discount must be a valid whole amount in paise."})
        }
        
                discountAmount = offer.discountValue;

       
        
    } else {
        throw new ValidationError({offer :"Invalid discount type found."});
    }
    
    return Math.min(discountAmount,maximumAllowedDiscount);
    
};






 const isOfferEligible = (offer, qualifyingAmountPaise , qualifyingQuantity) => {
    
    if(qualifyingAmountPaise < offer.minimumPurchaseAmount || qualifyingQuantity < offer.minimumQuantity) {
        return false;
    }
    
    return true ;
    
 }
 
 
 
 const getOfferQualifyingValues = (offer , cartItems) => {
    
    let qualifyingItems = [];
    
    if(offer.offerType === "PRODUCT") {
    
        qualifyingItems = cartItems.filter(item => item.variantId?.productId?._id.toString() === 
          offer.productId.toString()
    
    );
        
        
        
    } else if(offer.offerType === "CATEGORY") {
        
        qualifyingItems = cartItems.filter(item => item.variantId?.productId?.categoryId?._id.toString()=== offer.categoryId.toString());
        
    } else { 
        throw new ValidationError ({offerType :"Invalid offer type found."});
        
    }
    
    const qualifyingAmountPaise = qualifyingItems.reduce((total,item) => {
        const unitPricePaise = convertToPaise(item.variantId.price,"product price");
        
        return total + (unitPricePaise * item.quantity);
        
    },0  
);


const qualifyingQuantity = qualifyingItems.reduce((total,item) => total + item.quantity , 0);
    
 
return { qualifyingAmountPaise , qualifyingQuantity};


 };
 
 
 
 
 const getActiveOffersForCart = async(cartItems) => {
    if(!Array.isArray(cartItems)) {
        throw new ValidationError({cart :"Invalid cart items found"});
    } 
    
    
    const eligibleCartItems = cartItems.filter(item => item.isAvailable === true && Number.isSafeInteger(item.quantity) && item.quantity > 0 && item.quantity <=item.availableStock &&
     item.variantId?.productId?._id  && item.variantId?.productId?.categoryId?._id  );
 
 
 
 if(eligibleCartItems.length === 0) {
    return {offers :[] , eligibleCartItems :[]};
    
 }
 
 //collect the unique product and categoryIds
 const productIds = new Map();
 const categoryIds = new Map();
 
 for(const item of eligibleCartItems) {
    
    
    const product = item.variantId.productId;
    const category = product.categoryId;
    
    productIds.set(product._id.toString() , product._id);
    categoryIds.set(category._id.toString(), category._id);

 }
 
 //prepare offerSearch conditions
 
 const OfferTargets   = [
    {offerType : "PRODUCT" , productId : {$in : [...productIds.values()]}},


{offerType :"CATEGORY", categoryId : {$in :[...categoryIds.values()]}}

];

// fetch all the relevant active offers


const now = new Date();

const offers = await Offer.find({isActive: true , 
    
    startDate : {$lte : now},
    endDate :{$gte :now} ,
    $or : OfferTargets
}) 
.select("_id name offerType productId categoryId discountType discountValue minimumPurchaseAmount minimumQuantity createdAt")
.lean();

return {offers, eligibleCartItems};


 
};
 
 

const getProductListingOffersService = async (products) => {

    if (!Array.isArray(products)) {
        throw new ValidationError({
            products: "Invalid product list found."
        });
    }

    if (products.length === 0) {
        return new Map();
    }

    // Collect unique product IDs and category IDs.
    const productIds = new Map();
    const categoryIds = new Map();

    for (const product of products) {

        const productId = product?._id;
        const categoryId = product?.categoryId?._id;

        if (
            !mongoose.isValidObjectId(productId) ||
            !mongoose.isValidObjectId(categoryId)
        ) {
            throw new ValidationError({
                products: "Invalid product or category details found."
            });
        }

        productIds.set(
            productId.toString(),
            productId
        );

        categoryIds.set(
            categoryId.toString(),
            categoryId
        );
    }

    // Prepare the conditions for product and category offers.
    const offerTargets = [
        {
            offerType: "PRODUCT",
            productId: { $in: [...productIds.values()] }
        },
        {
            offerType: "CATEGORY",
            categoryId: { $in: [...categoryIds.values()] }
        }
    ];


    const now = new Date();

    const offers = await Offer.find({
        isActive: true,
        startDate: { $lte: now },
        endDate: { $gte: now },
        $or: offerTargets
    })
        .select(
            "_id name offerType productId categoryId discountType discountValue minimumPurchaseAmount minimumQuantity"
        )
        .lean();

    // Create a lookup to store offers against each product.
    const offersByProduct = new Map();

    for (const product of products) {

        offersByProduct.set(
            product._id.toString(),
            []
        );
    }

    // Attach matching product-level and category-level offers.
    for (const offer of offers) {

        for (const product of products) {

            const isProductOffer =
                offer.offerType === "PRODUCT" &&
                offer.productId.toString() === product._id.toString();

            const isCategoryOffer =
                offer.offerType === "CATEGORY" &&
                offer.categoryId.toString() === product.categoryId._id.toString();

            if (isProductOffer || isCategoryOffer) {

                offersByProduct.get(
                    product._id.toString()
                ).push(offer);
            }
        }
    }

    return offersByProduct;
};






const selectBestOffer =(offers, originalPricePaise, maximumAllowedDiscount) => {
    
    const eligibleOffers = [];
    
    for (const offer of offers) {
        const discountAmount = calculateDiscount(offer, originalPricePaise , maximumAllowedDiscount);
        
        
        if(discountAmount <=0) {
            continue;
        }
        eligibleOffers.push({offer,discountAmount});
        
    }
    
    
    eligibleOffers.sort((a,b) => {
        
        if(b.discountAmount !== a.discountAmount)  {
            
            return b.discountAmount - a.discountAmount;
        }
        
        if(a.offer.offerType !== b.offer.offerType) {
            return a.offer.offerType === "PRODUCT" ?-1 : 1;
        }
        
        const dateDiffernce = new Date(b.offer.createdAt) - new Date(a.offer.createdAt);
        
        if(dateDiffernce !== 0) {
            return dateDiffernce;
        }
        
        return b.offer._id.toString().localeCompare(a.offer._id.toString());
        
        
    });
    
    
    return eligibleOffers[0] || null;
    
    
}



const calculateVariantOfferService = async(variantId) => {
    
    const validatedVariantId = validateVariant(variantId);
    
    const variant = await ProductVariant.findOne({_id: validatedVariantId, isActive: true})
    .select("_id productId price minimumSellingPrice")
    .lean();
    
    if(!variant) {
        throw new ValidationError({variantId : "Product variant not found or inactive."})
    }
    
    
    const product = await Product.findOne({_id: variant.productId,isActive: true})
    .select("_id categoryId")
    .lean();
    
    if(!product) {
        throw new ValidationError({product : "Product not found or inactive."})
    }
    
    
    const category = await Category.findOne({_id: product.categoryId, isActive: true })
    .select("_id")
    .lean();
    
    
    if(!category) {
        throw new ValidationError({category :"Category not found or inactive."})
    }
    
    
    
    // converting variant prices into paise
    
    const originalPricePaise = convertToPaise (variant.price , "original price");
    
    const minimumSellingPricePaise = convertToPaise(variant.minimumSellingPrice ,"minimum selling price");
    
    
    if(minimumSellingPricePaise > originalPricePaise) {
        
        throw new ValidationError ({price :"Minimum selling price cannot exceed original price."})
    }
    
    const maximumAllowedDiscount = originalPricePaise - minimumSellingPricePaise;
    
  
    if(maximumAllowedDiscount === 0) {
        return {
            variantId: variant._id,
            originalPricePaise,
             minimumSellingPricePaise,
            discountAmountPaise : 0,
            finalPricePaise :originalPricePaise,
            appliedOffer : null
        }
    }
    
    const now = new Date();
    
    const offerConditions = {
        isActive: true,
        startDate : {$lte : now},
        endDate :{$gte: now}
    };
    
    
    
    // fetch product and category offers
    
    
    
    
    const[productOffers , categoryOffers] = await Promise.all([
        
        Offer.find({...offerConditions , offerType :"PRODUCT", productId: product._id})
        .select("_id name offerType discountType discountValue minimumPurchaseAmount minimumQuantity createdAt")
        .lean(),
        
        
        Offer.find({...offerConditions , offerType: "CATEGORY",categoryId: category._id})

        .select("_id name offerType discountType discountValue minimumPurchaseAmount minimumQuantity createdAt")
        .lean()
        
        
    ]);
    
    
    
    const offers = [...productOffers, ...categoryOffers];
    
    
    
    const eligibleOffers = offers.filter(offer => {
        return isOfferEligible (offer , originalPricePaise , 1);
    });
    
    const bestOffer = selectBestOffer(eligibleOffers , originalPricePaise , maximumAllowedDiscount);
    
    
    const discountAmount = bestOffer? bestOffer.discountAmount : 0;
    
    const finalPrice = originalPricePaise - discountAmount;
    
    
    return { variantId : variant._id , 
        originalPricePaise,
        minimumSellingPricePaise,
        discountAmountPaise : discountAmount,
        finalPricePaise : finalPrice,
        
        appliedOffer : bestOffer ? {
            offerId : bestOffer.offer._id ,
            name : bestOffer.offer.name,
            offerType : bestOffer.offer.offerType,
            discountType : bestOffer.offer.discountType,
            discountValue : bestOffer.offer.discountValue
         }
          : null
    };
       
    
};







const calculateCartOffersService = async(cartItems) => {
    
    const {offers , eligibleCartItems} = await getActiveOffersForCart(cartItems);
    
    
    const calculatedItems = eligibleCartItems.map(item => {
        
        const variant = item.variantId;
        const product = variant.productId;
        const category = product.categoryId;
        
        
        const originalPricePaise = convertToPaise(variant.price, "original price");
        
        const minimumSellingPricePaise = convertToPaise( variant.minimumSellingPrice ,"minimum selling price");
        
        if(minimumSellingPricePaise > originalPricePaise) {
            throw new ValidationError({price : "Minimum selling price cannot exceed original price"});
        }
        
        const maximumAllowedDiscount = originalPricePaise - minimumSellingPricePaise;
        
        
        const matchingOffers = offers.filter(offer => {
            
              
            if(offer.offerType === "PRODUCT") {
                return offer.productId.toString() === product._id.toString();
            }
            
            if(offer.offerType === "CATEGORY") {
                return offer.categoryId.toString() === category._id.toString();
            }
            
          return   false;
            
            
        });
        
        
        
const eligibleOffers = matchingOffers.filter(offer => {

    const { qualifyingAmountPaise, qualifyingQuantity } =
        getOfferQualifyingValues(offer, eligibleCartItems);

    return isOfferEligible(
        offer,
        qualifyingAmountPaise,
        qualifyingQuantity
    );

});
        
        
        const bestOffer = selectBestOffer(eligibleOffers,originalPricePaise,maximumAllowedDiscount);
       
        
        const discountAmountPaise = bestOffer? bestOffer.discountAmount : 0 ;
        
        const finalPricePaise = originalPricePaise - discountAmountPaise;
        
        return  {
            ...item , originalPricePaise , minimumSellingPricePaise , discountAmountPaise , finalPricePaise ,
            
            appliedOffer : bestOffer ?{
                
                offerId : bestOffer.offer._id,
               name : bestOffer.offer.name,
               offerType :bestOffer.offer.offerType,
               discountType : bestOffer.offer.discountType,
               discountValue : bestOffer.offer.discountValue
             
            } : null
            
        };
      
    });
    
    
    //preserving the unavailable cart items without applying offers
    
    const calculatedItemsMap = new Map(calculatedItems.map(item => 
        [item._id.toString(), item]));
    
        
        return cartItems.map(item => calculatedItemsMap.get(item._id.toString()) || item);
        
};






module.exports = {calculateVariantOfferService , calculateCartOffersService , getProductListingOffersService};



