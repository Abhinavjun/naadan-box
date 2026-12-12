
const mongoose = require("mongoose");

const Wishlist = require("../models/wishlistModel");
const Product = require("../models/productModel");
const Category = require("../models/categoryModel");

const ValidationError = require("../utils/validationError");
const { addToCartService } = require("./cartService");
const ProductVariant = require("../models/productVariantModel");





const validateProductId = (productId) => {
    if (
        typeof productId !== "string" ||
        !mongoose.Types.ObjectId.isValid(productId)
    ) {
        throw new ValidationError({
            productId: "Please provide a valid product ID."
        });
    }
};




const getActiveProductForWishlist = async (productId) => {
    const product = await Product.findOne({
        _id: productId,
        isActive: true
    })
        .select("_id name categoryId images")
        .lean();

    if (!product) {
        throw new ValidationError({
            productId: "This product is currently unavailable."
        });
    }

    const category = await Category.findOne({
        _id: product.categoryId,
        isActive: true
    })
        .select("_id")
        .lean();

    if (!category) {
        throw new ValidationError({
            productId: "This product is currently unavailable."
        });
    }

    return product;
};
const addToWishlistService = async (userId, productId) => {

    validateProductId(productId);

    // 2. Validate product and category availability.
    await getActiveProductForWishlist(productId);

    const existingItem = await Wishlist.findOne({
        userId,
        productId
    });

    if (existingItem) {
        throw new ValidationError({
            productId: "This product is already in your wishlist."
        });
    }

    const wishlistItem = await Wishlist.create({
        userId,
        productId
    });

    return wishlistItem;
};





const removeFromWishlistService = async (userId, productId) => {

    validateProductId(productId);

    const deletedItem = await Wishlist.findOneAndDelete({
        userId,
        productId
    });

    if (!deletedItem) {
        throw new ValidationError({
            productId: "This product was not found in your wishlist."
        });
    }

    return deletedItem;
};







const getWishlistService = async (userId) => {

    const wishlistItems = await Wishlist.find({ userId })
        .populate({
            path: "productId",
            match: { isActive: true },
            select: "name description images minPrice maxPrice categoryId",
            populate: {
                path: "categoryId",
                match: { isActive: true },
                select: "name"
            }
        })
        .sort({ createdAt: -1 })
        .lean();

    // Exclude unavailable products from the displayed wishlist.
    const availableWishlistItems = wishlistItems.filter(
        (item) =>
            item.productId &&
            item.productId.categoryId
    );

    return availableWishlistItems;
};





const moveWishlistItemToCartService = async (userId,productId,variantId,quantity=1) => {
    
    validateProductId(productId);
    
    
    if(typeof variantId !== "string" || !mongoose.Types.ObjectId.isValid(variantId)) {
        throw new ValidationError({ variantId :"Please provide a valid product variant Id."})
    }
    
    const session = await mongoose.startSession();
    
    
    let cartItem;
    
    try {
        
    // do all operations inside one transaction.
    
    await session.withTransaction(async () => {
        
        const wishlistItem = await Wishlist.findOne({userId, productId}).session(session);
        
        
        if(!wishlistItem) {
            throw new ValidationError({productId :" This product was not found in your wishlist"})
        }
        
        const product = await Product.findOne ({_id : productId, isActive: true})
        .select("_id categoryId").session(session).lean();
        
        
        if(!product) {
            throw new ValidationError({productId: "This product is currently unavailable."});
        }
        
        
        const category = await Category.findOne({_id: product.categoryId, isActive : true})
        .select("_id").session(session).lean();
        
        if(!category) {
            throw new ValidationError({productId :"This product is currently unavailable"});
            
        }
        
        
        const variant = await ProductVariant.findOne({_id: variantId, productId,isActive: true}).session(session).lean();
        
        
        if(!variant) {
            throw new ValidationError({variantId :"The selected variant is invalid or unavailable."});
        }
        
        
        // setting the items to the above declared variable
        cartItem = await addToCartService(userId,variantId,quantity,session);
        
        
        
        
        // remove the products from the wishlist.
        
        
        const deletedWishlistItem = await Wishlist.findOneAndDelete({userId,productId}).session(session);
        
        if(!deletedWishlistItem) {
            
            throw new ValidationError ({  productId : "Unable to remove this product from your wishlist"});
        }
     
    });
    
    return cartItem;
        
        

    } finally {
        
        // always close the data base session
        
        await session.endSession();
        
        
    }
    
    
}
















module.exports = {
    addToWishlistService,
    removeFromWishlistService,
    getWishlistService,
    moveWishlistItemToCartService
};







