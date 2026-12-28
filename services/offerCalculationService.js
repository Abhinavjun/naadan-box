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
const convertToPaise = (price, fieldName, allowZero = false) => {

    if (
        typeof price !== "number" ||
        !Number.isFinite(price) ||
        (allowZero ? price < 0 : price <= 0)
    ) {
        throw new ValidationError({
            price: `Invalid ${fieldName} found`
        });
    }

    const priceString = price.toString();

    const decimalPart = priceString.split(".")[1] || "";

    if (decimalPart.length > 2) {
        throw new ValidationError({
            price: `Invalid ${fieldName} precision found`
        });
    }

    const priceInPaise = Math.round(price * 100);

    if (!Number.isSafeInteger(priceInPaise)) {
        throw new ValidationError({
            price: `${fieldName} exceeds the allowed price limit`
        });
    }

    return priceInPaise;
};

// caluculte the discount in paise



const calculateDiscount = (offer, originalPricePaise, maximumAllowedDiscount) => {

    if (!offer || typeof offer !== "object" || Array.isArray(offer)) {
        throw new ValidationError({
            offer: "Invalid offer details found"
        });
    }

    if (!Number.isSafeInteger(originalPricePaise) || originalPricePaise <= 0) {
        throw new ValidationError({
            originalPricePaise: "Invalid original price found"
        });
    }

    if (
        !Number.isSafeInteger(maximumAllowedDiscount) ||
        maximumAllowedDiscount < 0 ||
        maximumAllowedDiscount > originalPricePaise
    ) {
        throw new ValidationError({
            maximumAllowedDiscount: "Invalid maximum discount found"
        });
    }

    if (
        typeof offer.discountValue !== "number" ||
        !Number.isFinite(offer.discountValue) ||
        offer.discountValue <= 0
    ) {
        throw new ValidationError({
            discountValue: "Invalid discount value found"
        });
    }

    let discountAmount = 0;

    if (offer.discountType === "PERCENTAGE") {

        const percentageString = offer.discountValue.toString();
        const decimalPart = percentageString.split(".")[1] || "";

        if (offer.discountValue > 99 || decimalPart.length > 2) {
            throw new ValidationError({
                discountValue: "Invalid percentage discount found."
            });
        }

        const percentageInBasisPoints = Math.round(offer.discountValue * 100);

        const calculatedDiscount =
            (BigInt(originalPricePaise) * BigInt(percentageInBasisPoints) + 5000n) / 10000n;

        discountAmount = Number(calculatedDiscount);

    } else if (offer.discountType === "FIXED") {

        if (!Number.isSafeInteger(offer.discountValue)) {
            throw new ValidationError({
                discountValue: "Fixed discount must be a valid whole amount in paise."
            });
        }

        discountAmount = offer.discountValue;

    } else {

        throw new ValidationError({
            offer: "Invalid discount type found."
        });
    }

    if (!Number.isSafeInteger(discountAmount)) {
        throw new ValidationError({
            discountValue: "Calculated discount exceeds the allowed limit."
        });
    }

    return Math.min(discountAmount, maximumAllowedDiscount);
};


 
const getActiveOffersForCart = async (cartItems) => {

    if (!Array.isArray(cartItems)) {
        throw new ValidationError({
            cart: "Invalid cart items found"
        });
    }

    const eligibleCartItems = cartItems.filter(item => {

        if (!item || typeof item !== "object" || Array.isArray(item)) {
            return false;
        }

        const product = item.variantId?.productId;
        const category = product?.categoryId;

        return (
            item.isAvailable === true &&
            Number.isSafeInteger(item.quantity) &&
            item.quantity > 0 &&
            Number.isSafeInteger(item.availableStock) &&
            item.availableStock >= 0 &&
            item.quantity <= item.availableStock &&
            mongoose.isValidObjectId(product?._id) &&
            mongoose.isValidObjectId(category?._id)
        );
    });

    if (eligibleCartItems.length === 0) {
        return {
            offers: [],
            eligibleCartItems: []
        };
    }

    // Collect unique product and category IDs.
    const productIds = new Map();
    const categoryIds = new Map();

    for (const item of eligibleCartItems) {

        const product = item.variantId.productId;
        const category = product.categoryId;

        productIds.set(product._id.toString(), product._id);
        categoryIds.set(category._id.toString(), category._id);
    }

    // Prepare offer search conditions.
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

    // Fetch all relevant active offers.
    const now = new Date();

    const offers = await Offer.find({
        isActive: true,
        startDate: { $lte: now },
        endDate: { $gte: now },
        $or: offerTargets
    })
        .select("_id name offerType productId categoryId discountType discountValue createdAt")
        .lean();

    return {
        offers,
        eligibleCartItems
    };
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

        productIds.set(productId.toString(), productId);
        categoryIds.set(categoryId.toString(), categoryId);
    }

    // Fetch applicable active offers in one query.
    const now = new Date();

    const offers = await Offer.find({
        isActive: true,
        startDate: { $lte: now },
        endDate: { $gte: now },
        $or: [
            {
                offerType: "PRODUCT",
                productId: { $in: [...productIds.values()] }
            },
            {
                offerType: "CATEGORY",
                categoryId: { $in: [...categoryIds.values()] }
            }
        ]
    })
        .select(
            "_id name offerType productId categoryId discountType discountValue createdAt"
        )
        .lean();

    // Prepare offer lookup for each product.
    const offersByProduct = new Map();

    for (const product of products) {
        offersByProduct.set(product._id.toString(), []);
    }

// Group unique products by category.
const productsByCategory = new Map();

for (const product of products) {

    const categoryKey = product.categoryId._id.toString();
    const productKey = product._id.toString();

    if (!productsByCategory.has(categoryKey)) {
        productsByCategory.set(categoryKey, new Set());
    }

    productsByCategory.get(categoryKey).add(productKey);
}

    // Attach each offer to its matching product(s).
    for (const offer of offers) {

        if (offer.offerType === "PRODUCT") {

            const productKey = offer.productId.toString();

            offersByProduct.get(productKey)?.push(offer);
        }
        

       if (offer.offerType === "CATEGORY") {

    const categoryKey = offer.categoryId.toString();

    const matchingProducts =
        productsByCategory.get(categoryKey) || new Set();

    for (const productKey of matchingProducts) {
        offersByProduct.get(productKey)?.push(offer);
    }
}

    }

    return offersByProduct;
};





const selectBestOffer =(offers, originalPricePaise, maximumAllowedDiscount) => {
    
    
      if (!Array.isArray(offers)) {
        throw new ValidationError({
            offers: "Invalid offer list found."
        });
    }

    if (offers.length === 0) {
        return null;
    }
    
    
    const eligibleOffers = [];
    
    for (const offer of offers) {
        
        
        
        
             if ( !offer || typeof offer !== "object" ||Array.isArray(offer) || !mongoose.isValidObjectId(offer._id) || !["PRODUCT", "CATEGORY"].includes(offer.offerType) ||
            !(offer.createdAt instanceof Date) && !Number.isFinite(new Date(offer.createdAt).getTime())
        ) {
            throw new ValidationError({
                offer: "Invalid offer details found."
            });
        }
        
        
        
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



const calculateListingVariantOffersService = (variants, offersByProduct) => {
    
        if (!Array.isArray(variants) || !(offersByProduct instanceof Map)) {
        throw new ValidationError({
            variants: "Invalid variant or offer details found."
        });
    }
    
    const calculatedVariants = new Map();
    
    for(const variant of variants) {
        
        
             if (    !variant ||typeof variant !== "object" ||  Array.isArray(variant) || !mongoose.isValidObjectId(variant._id)) {
            throw new ValidationError({
                variant: "Invalid variant details found."
            });
        }

        const variantId = variant._id.toString();

        if (calculatedVariants.has(variantId)) {
            throw new ValidationError({
                variant: "Duplicate variant found."
            });
        }

        
        const productId = variant.productId?.toString();
        
        
         if (!productId || !mongoose.isValidObjectId(productId)) {
            throw new ValidationError({
                variant: "Invalid product details found."
            });
         }
         
         
         
         // get the offfer to this variants product
         const matchingOffers = offersByProduct.get(productId) || [];
         
         
         // price to paise
         
         const originalPricePaise = convertToPaise(variant.price, "originalPrice");
         
         const minimumSellingPricePaise = convertToPaise( variant.minimumSellingPrice, "minimum selling price", true);
         
         
             if (minimumSellingPricePaise > originalPricePaise) {
            throw new ValidationError({
                price: "Minimum selling price cannot exceed original price."
            });
        }
        
        
        const maximumAllowedDiscount = originalPricePaise - minimumSellingPricePaise;
        
        const bestOffer = selectBestOffer(matchingOffers,originalPricePaise,maximumAllowedDiscount);
        
        const discountAmountPaise = bestOffer ? bestOffer.discountAmount : 0;
        
        const finalPricePaise = originalPricePaise - discountAmountPaise;
        
         
        
        calculatedVariants.set(variant._id.toString(), {
            
            variantId : variant._id ,
            originalPricePaise ,
            minimumSellingPricePaise,
            discountAmountPaise,
            finalPricePaise,
            
            discountPercentage : Math.round( (discountAmountPaise / originalPricePaise) * 100),
            appliedOffer : bestOffer ?
            
            { offerId : bestOffer.offer._id ,
                name : bestOffer.offer.name,
                offerType : bestOffer.offer.offerType,
                discountType : bestOffer.offer.discountType,
                discountValue : bestOffer.offer.discountValue
            } : null
            
        })
        
  
    }
    
    return calculatedVariants;
    
    
};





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
    
    const minimumSellingPricePaise = convertToPaise(variant.minimumSellingPrice ,"minimum selling price", true);
    
    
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
         .select("_id name offerType discountType discountValue createdAt")
        .lean(),
        
        
        Offer.find({...offerConditions , offerType: "CATEGORY",categoryId: category._id})

        .select("_id name offerType discountType discountValue createdAt")
        .lean()
        
        
    ]);
    
    
    
    
    const offers = [...productOffers, ...categoryOffers];

const bestOffer = selectBestOffer(
    offers,
    originalPricePaise,
    maximumAllowedDiscount
);
    
    
    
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
    
    
    if (  !Array.isArray(cartItems) ||cartItems.some(item =>   !item ||     typeof item !== "object" ||   Array.isArray(item) ||   !mongoose.isValidObjectId(item._id) )
) {
    throw new ValidationError({  cart: "Invalid cart items found." });
}
    
    const {offers , eligibleCartItems} = await getActiveOffersForCart(cartItems);
    
    
    const calculatedItems = eligibleCartItems.map(item => {
        
        const variant = item.variantId;
        const product = variant.productId;
        const category = product.categoryId;
        
        
        const originalPricePaise = convertToPaise(variant.price, "original price");
        
        const minimumSellingPricePaise = convertToPaise( variant.minimumSellingPrice ,"minimum selling price", true);
        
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
  
        

        
        
        
        
const bestOffer = selectBestOffer(
    matchingOffers,
    originalPricePaise,
    maximumAllowedDiscount
);
       
        
        const discountAmountPaise = bestOffer? bestOffer.discountAmount : 0 ;
        
        const finalPricePaise = originalPricePaise - discountAmountPaise;
        
        
        
        
        const originalItemTotalPaise = originalPricePaise * item.quantity;
        
        const itemDiscountPaise = discountAmountPaise * item.quantity;
        
        const finalItemTotalPaise = finalPricePaise * item.quantity;
        
             if (!Number.isSafeInteger(originalItemTotalPaise) ||!Number.isSafeInteger(itemDiscountPaise) ||!Number.isSafeInteger(finalItemTotalPaise)) {
    throw new ValidationError({
        price: "Cart item total exceeds the allowed price limit."
    });
}
        
        
        
        
        return  {
            ...item , originalPricePaise , minimumSellingPricePaise , discountAmountPaise , finalPricePaise ,
            
            originalItemTotalPaise, itemDiscountPaise , finalItemTotalPaise,
            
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






module.exports = {calculateVariantOfferService , calculateCartOffersService , getProductListingOffersService , calculateListingVariantOffersService};



