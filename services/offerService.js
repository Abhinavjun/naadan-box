const mongoose = require("mongoose");

const Product = require("../models/productModel");
const Category = require("../models/categoryModel");
const Offer = require("../models/offerModel");
const ProductVariant = require("../models/productVariantModel");

const ValidationError = require("../utils/validationError");






const validateOfferName = (nameInput) => {
    if(typeof nameInput !== "string") {
        throw new ValidationError({ name : "Offer name must be a string"});
    }
    
    
    
const name = nameInput.trim().replace(/\s+/g, " ");
if(!name) {
    throw new ValidationError({name: "Offer name is required"});
}
    
    
    if( name.length < 2 || name.length > 100) {
        throw new ValidationError({name :"Offer name must contain 2 to 100 characters."});
    } 
   
   
    if (/[\u0000-\u001F\u007F]/.test(name)) {
        throw new ValidationError({
            name: "Offer name contains invalid characters."
        });
    }
    
    
    return name ;
    
}



const validateOfferTarget = (offerType ,productIdInput , categoryIdInput) => {
 
 
    if(!["PRODUCT", "CATEGORY"].includes(offerType)) {
        throw new ValidationError({offerType : "Choose a valid offer Type."})
    }
    
    
    let productId = null;
    let categoryId = null;
    
    
    if(offerType === "PRODUCT") {
        
        if(typeof productIdInput !== "string" || !/^[a-fA-F0-9]{24}$/.test(productIdInput.trim()) || !mongoose.isValidObjectId(productIdInput.trim())  ) {
            throw new ValidationError ({productId: "Select a valid product."})
            
        }
        
        
        productId = productIdInput.trim();
        
       if(categoryIdInput !== undefined && categoryIdInput !== null && categoryIdInput !== "") {
        throw new ValidationError({categoryId : "Category must not be provided for a product offer"});
       } 
        
  
    } else {
        
        
         if ( typeof categoryIdInput !== "string" ||  !/^[a-fA-F0-9]{24}$/.test(categoryIdInput.trim()) || !mongoose.isValidObjectId(categoryIdInput.trim())) {
                
            throw new ValidationError({ categoryId: "Select a valid category."});
        }

        categoryId = categoryIdInput.trim();
        
        
        
         if ( productIdInput !== undefined &&  productIdInput !== null &&   productIdInput !== "") {
            throw new ValidationError({
                productId: "Product must not be provided for a category offer."
            });
        }
          
    }
    
    return { productId, categoryId};
    
 
};



const validateDiscount =  (discountType,discountValueInput) => {
    
    
     if (!["PERCENTAGE", "FIXED"].includes(discountType)) {
        throw new ValidationError({      discountType: "Choose a valid discount type."});
    }
    
    if( ( typeof discountValueInput !== "number" && typeof discountValueInput !== "string" )  || typeof discountValueInput === "string" && !discountValueInput.trim()) {
        
        throw new ValidationError({ discountValue :"Discount value is required."});
        
    }
    
    
    const discountValueString = String(discountValueInput).trim();
    
    
       if (!/^\d+(\.\d{1,2})?$/.test(discountValueString)) {
        throw new ValidationError({
            discountValue: "Enter a valid discount with a maximum of 2 decimal places."
        });
    }
    

    const discountValue = Number(discountValueString);
    
     if (
        !Number.isFinite(discountValue) ||
        discountValue <= 0 ||
        !Number.isSafeInteger(Math.round(discountValue * 100))
    ) {
        throw new ValidationError({
            discountValue: "Discount value must be greater than zero and within the allowed amount."
        });
    }
    
    
    if(discountType === "PERCENTAGE" && discountValue > 100) {
        
        throw new ValidationError ({discountValue :"Percentage discount cannot exceed 100%"})
        
    }
    
    
    
    
    let finalDiscountValue = discountValue;
    
    if(discountType === "FIXED") {
        finalDiscountValue = Math.round(discountValue * 100);
    }
    
    if(!Number.isSafeInteger (finalDiscountValue)) {
        throw new ValidationError({discountValue : "Fixed discount amount exceeds the allowed limit."})
    }
    
    
    return { discountType , discountValue : finalDiscountValue};
  
    
    
    
};







const validateOfferDate = (dateInput , fieldName , isEndDate = false) => {
    
    if(typeof dateInput !== "string" ||  !/^\d{4}-\d{2}-\d{2}$/.test(dateInput) ) {
        throw new ValidationError ({[fieldName] : "Enter a valid date"})
    }
    
    const [ year, month , day] = dateInput.split("-").map(Number);
    
    const calendarDate =  new Date(Date.UTC (year, month-1, day));
    
    if(calendarDate.getUTCFullYear() !== year || calendarDate.getUTCMonth() !== month-1 || calendarDate.getUTCDate()!== day) {
        
        throw new ValidationError({[ fieldName ] : "Enter a valid calendar date."});
    }
    
    const time = isEndDate ?"23:59:59.999" : "00:00:00.000";
    
    return new Date(`${dateInput}T${time}+05:30`);
    
    
};




const validateOfferStartDate = (startDate) => {
    const today = new Date().toLocaleDateString("en-CA", 
        {timeZone : "Asia/kolkata"});
    
    
    const selectedDate = startDate.toLocaleDateString("en-CA" ,
    {timeZone : "Asia/kolkata"});
    
    
    if(selectedDate < today) {
        throw new ValidationError({startDate : "Offer start date cannot be in the past"});
    }
    
    
    
};








const validateOfferDateRange = (startDate , endDate) => {
    if(endDate <= startDate) {
        throw new ValidationError({endDate :"End date must be later than start Date."});
    }
    
}



const validateOfferTargetAvailability = async (offerType, productId, categoryId) => {

    // PRODUCT OFFER VALIDATION
    if (offerType === "PRODUCT") {

        const product = await Product.findOne({
            _id: productId,
            isActive: true
        })
        .select("_id categoryId")
        .lean();

        if (!product) {
            throw new ValidationError({
                productId: "Selected product does not exist or is inactive."
            });
        }

        // Check whether the product's category is active
        const category = await Category.findOne({
            _id: product.categoryId,
            isActive: true
        })
        .select("_id")
        .lean();

        if (!category) {
            throw new ValidationError({
                productId: "The selected product belongs to an inactive or unavailable category."
            });
        }

    }

    // CATEGORY OFFER VALIDATION
    else if (offerType === "CATEGORY") {

        const category = await Category.findOne({
            _id: categoryId,
            isActive: true
        })
        .select("_id")
        .lean();

        if (!category) {
            throw new ValidationError({
                categoryId: "Selected category does not exist or is inactive."
            });
        }

    }

};


//

const createOfferService = async(offerData) => {
    
    if(!offerData || typeof offerData !== "object" || Array.isArray(offerData)) {
        throw new ValidationError({offer : "Invalid offer Details"});
    }
    
    const name = validateOfferName (offerData.name);
    
    
const offerType = offerData.offerType;

const { productId, categoryId } = validateOfferTarget(
    offerType,
    offerData.productId,
    offerData.categoryId
);    
    
    const {discountType , discountValue} = validateDiscount(offerData.discountType , offerData.discountValue);
    
    const startDate = validateOfferDate (offerData.startDate , "startDate");
    
    validateOfferStartDate(startDate);
    
    const endDate =  validateOfferDate(offerData.endDate, "endDate", true);
    
    
    
    validateOfferDateRange(startDate, endDate);
    
    
    const minimumPurchaseAmountInput = offerData.minimumPurchaseAmount === undefined ? 0 : offerData.minimumPurchaseAmount;
    
    const minimumPurchaseAmountString = String(minimumPurchaseAmountInput).trim();

    

    if (!/^\d+(\.\d{1,2})?$/.test(minimumPurchaseAmountString)) {
    throw new ValidationError({
        minimumPurchaseAmount: "Enter a valid minimum purchase amount with a maximum of 2 decimal places."
    });
}



    
    
    
    const minimumPurchaseAmount = Number(minimumPurchaseAmountInput);
    
    if(!Number.isFinite (minimumPurchaseAmount) || minimumPurchaseAmount <0 || !Number.isSafeInteger(Math.round(minimumPurchaseAmount * 100))) {
        
        throw new ValidationError({minimumPurchaseAmount : "Minimum purchase amount must be a valid non-negative amount."})
        
    }
    
    
    
    const minimumPurchaseAmountPaise = Math.round(minimumPurchaseAmount * 100);
    
    const minimumQuantityInput  = offerData.minimumQuantity === undefined ?1 : offerData.minimumQuantity;
    
    
      if (
        (typeof minimumQuantityInput !== "number" &&
            typeof minimumQuantityInput !== "string") ||
        (typeof minimumQuantityInput === "string" &&
            !/^[1-9]\d*$/.test(minimumQuantityInput.trim()))
    ) {
        throw new ValidationError({
            minimumQuantity: "Minimum quantity must be a positive integer."
        });
    }
    
    
    const minimumQuantity = Number(minimumQuantityInput);
    
    if(!Number.isSafeInteger(minimumQuantity) || minimumQuantity <1) {
        throw new ValidationError ({minimumQuantity : "Minimum quantity must be a positive integer."});
    }
    
    
    
    
    
// Validate active status
let isActive = true;

if (offerData.isActive !== undefined) {

    if (typeof offerData.isActive !== "boolean") {
        throw new ValidationError({
            isActive: "Offer status must be true or false."
        });
    }

    isActive = offerData.isActive;
}  



 // checking the product or category based availability
    
    await validateOfferTargetAvailability(offerType , productId , categoryId);
    
    const offer = await Offer.create({name ,
        offerType,
        productId, categoryId ,
        discountType , discountValue ,
       minimumPurchaseAmount : minimumPurchaseAmountPaise,minimumQuantity,  startDate , endDate ,
        isActive
    });
    
    return offer;
    
    };
    
   
  





const getOfferService = async(query) => {
    
    if(!query || typeof query !== "object" || Array.isArray(query)) {
        throw new ValidationError({query : "Invalid offer search parameters"})
    }
    
    
    const page = query.page === undefined ? 1: Number(query.page);
    const limit = query.limit === undefined ? 10 :Number(query.limit);
    
    if(!Number.isSafeInteger(page) || page <1) {
        throw new ValidationError({page : "Page must be a valid positive integer."});
    }
    
    if(!Number.isSafeInteger (limit) || limit <1 || limit > 50) {
        throw new ValidationError({limit : "limit must be between 1 and 50."});
    }
    
    
    const filter ={};
    if(query.search !== undefined) {
        
        if(typeof query.search !== "string") {
            throw new ValidationError({search : "Search must be a string."});
        }
        
        const search = query.search.trim();
        
        if(search.length > 100) {
            throw new ValidationError({search : "Search cannot exceed 100 characters"});
        }
        
        
        if(search) {
            const escapedSearch = search.replace( /[.*+?^${}()|[\]\\]/g, "\\$&") ;
            
            filter.name ={ $regex : escapedSearch , $options : "i"};
            
        }
  
    }
    
    
    // filter by offer type
    if(query.offerType !== undefined && query.offerType !== "") {
        
        if(!["PRODUCT", "CATEGORY"].includes(query.offerType)) {
            throw new ValidationError({offerType : "Choose a valid offer type."});
        }
        
        
        filter.offerType = query.offerType;

    }
    
    
// by active status

if(query.isActive !== undefined && query.isActive !== "") {
    
    
    if(query.isActive !== "true" && query.isActive !== "false") {
        throw new ValidationError({isActive : "Choose a valid offer status"});
    }
    
    filter.isActive = query.isActive === "true";
    
    
}


const skip =  (page -1) * limit;

const [offers , totalOffers] = await Promise.all([ 
    Offer.find(filter)
    .populate("productId", "name")
    .populate ("categoryId", "name")
    .sort({createdAt:-1 , _id: -1})
    .skip(skip)
    .limit(limit)
    .lean(),
    
    
    Offer.countDocuments(filter)
]);


const totalPages = Math.ceil(totalOffers / limit);

return{offers , pagination : { totalOffers,currentPage : page,totalPages,limit}};



    
    
}

const getOfferByIdService = async(offerId) => {
    
    
     if (
        typeof offerId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(offerId.trim()) ||
        !mongoose.isValidObjectId(offerId.trim())
    ) {
        throw new ValidationError({
            offerId: "Invalid offer ID."
        });
    }
    
    
    const offer = await Offer.findById(offerId.trim())
    .populate ("productId", "name")
    .populate("categoryId", "name")
    .lean();
    
    
    if(!offer) {
        throw new ValidationError({ offerId : "Offer not found."})
    }
    
    return offer;
    
    
    
    
};




const updateOfferService = async(offerId, updateData) => {
    
    if(!updateData || typeof updateData !== "object" || Array.isArray(updateData)) {
        throw new ValidationError({offer : "Invalid offer update details"});
        
    }
    
    const allowedFields = ["name" , "offerType", "productId", "categoryId" ,"discountType", "discountValue" , "minimumPurchaseAmount", "minimumQuantity","startDate", "endDate" , "isActive"];
    
    const receivedFields = Object.keys(updateData);
    
    for(const field of receivedFields) {
        if(!allowedFields.includes(field)) {
            throw new ValidationError({[field]: "This field cannot be updated"});
        }
    }
    
    
    if(receivedFields.length === 0) {
        throw new ValidationError({offer : "Provide at least one field to update."})
    }
    
    if( typeof offerId !== "string" ||  !/^[a-fA-F0-9]{24}$/.test(offerId.trim()) ||  !mongoose.isValidObjectId(offerId.trim()) ) {
        throw new ValidationError({offerId :"Invalid offer ID"});
        
    }
    
    const offer = await Offer.findById(offerId.trim());
    
    if(!offer) {
        throw new ValidationError({offerId : "offer not found."});
    }
    
    if(updateData.name !== undefined) {
        offer.name = validateOfferName(updateData.name);
    }
    
    
    const offerType = updateData.offerType !== undefined ? updateData.offerType :offer.offerType;
    
    let  productIdInput = updateData.productId !== undefined ? updateData.productId : offer.productId?.toString();
    
    let categoryIdInput = updateData.categoryId !== undefined ? updateData.categoryId : offer.categoryId ?.toString();
    
    
    // ignore the old targets when changing offer type
    
    if(offerType !== offer.offerType) {
        
        if(offerType === "PRODUCT" && updateData.categoryId === undefined) {
            categoryIdInput = null;
            
        }
        
        if(offerType === "CATEGORY" && updateData.productId === undefined) {
            productIdInput = null ;
        } 
        
        
    }
    
    
    
    const {productId , categoryId} = validateOfferTarget(offerType,productIdInput , categoryIdInput);
    
   
    const discountType = updateData.discountType !== undefined ? updateData.discountType : offer.discountType;
    
    let discountValue;
    
    if(updateData.discountValue !== undefined) {
        const discount = validateDiscount(discountType , updateData.discountValue);
      
        discountValue = discount.discountValue;
    
    
    } else if(discountType !== offer.discountType) {
        throw new ValidationError({discountValue : "Provide a new discount value when changing the discount type."});
        
    }  else {
        discountValue = offer.discountValue;
    }
    
      

    // validate the date range
    
    const startDate = updateData.startDate !== undefined ? validateOfferDate(updateData.startDate ,"startDate") : offer.startDate;
    
    
    if(updateData.startDate !== undefined && startDate.getTime() !== offer.startDate.getTime()) {
        validateOfferStartDate(startDate);
    }
    
    
    const endDate = updateData.endDate !== undefined ? validateOfferDate(updateData.endDate, "endDate", true) : offer.endDate;
    
    
    
    validateOfferDateRange(startDate , endDate);
    

    
    let isActive = offer.isActive;
    
    if(updateData.isActive !== undefined) {
        
        if(typeof updateData.isActive !== "boolean") {
            throw new ValidationError({ isActive :"Offer must be true or false"})
        }
        isActive = updateData.isActive;
    }
    
  
  if(isActive) {
    
    await validateOfferTargetAvailability(offerType, productId , categoryId);
  }  
    
    
    
    let minimumPurchaseAmountPaise = offer.minimumPurchaseAmount;
    
    if(updateData.minimumPurchaseAmount !== undefined) {
        const minimumPurchaseAmountString = String(updateData.minimumPurchaseAmount).trim();
        
         if (!/^\d+(\.\d{1,2})?$/.test(minimumPurchaseAmountString)) {
        throw new ValidationError({
            minimumPurchaseAmount: "Enter a valid minimum purchase amount."
        });
    }

    
    const minimumPurchaseAmount = Number(minimumPurchaseAmountString);
    
    if(!Number.isFinite(minimumPurchaseAmount) || !Number.isSafeInteger(Math.round(minimumPurchaseAmount * 100))) {
        throw new ValidationError({minimumPurchaseAmount  : "Enter a valid non-negative amount."})
    }
    
    
    minimumPurchaseAmountPaise = Math.round(minimumPurchaseAmount * 100);
        
        
    }
    
    
    
    
    
    let minimumQuantity = offer.minimumQuantity;

if (updateData.minimumQuantity !== undefined) {
    const minimumQuantityString = String(updateData.minimumQuantity).trim();

    if (!/^[1-9]\d*$/.test(minimumQuantityString)) {
        throw new ValidationError({
            minimumQuantity: "Minimum quantity must be a positive integer."
        });
    }

    minimumQuantity = Number(minimumQuantityString);

    if (!Number.isSafeInteger(minimumQuantity)) {
        throw new ValidationError({
            minimumQuantity: "Minimum quantity must be a valid positive integer."
        });
    }
}
    
    
    
    
    
    
    
      // Apply updated values
    offer.offerType = offerType;
    offer.productId = productId;
    offer.categoryId = categoryId;
    offer.discountType = discountType;
    offer.discountValue = discountValue;
    offer.minimumPurchaseAmount = minimumPurchaseAmountPaise;
    offer.minimumQuantity = minimumQuantity;
    offer.startDate = startDate;
    offer.endDate = endDate;
    offer.isActive = isActive;
    

    await offer.save();
    
    
    return offer;

    
}



const changeOfferStatusService = async(offerId, isActive) => {
    
    if(typeof offerId !== "string" || !/^[a-fA-F0-9]{24}$/.test(offerId.trim()) ||  !mongoose.isValidObjectId(offerId.trim()) ) {
        
        throw new ValidationError({offerId : "Invalid offer ID"});
    }
    
    if(typeof isActive !== "boolean") {
        throw new ValidationError ({isActive : "Offer status must be true or false."});
        
    }
    
    
    const offer = await Offer.findById(offerId.trim());
    
    if(!offer) {
        throw new ValidationError({offerId : "Offer not found"})
    }
    
    
    if(isActive) {
        await validateOfferTargetAvailability (offer.offerType ,offer.productId ?.toString(), offer.categoryId ?.toString());
    }
    
    
    
    offer.isActive = isActive;
    
    await offer.save();
    
    return offer;
            
        
};







module.exports = {
    createOfferService,
    getOfferService,
    getOfferByIdService,
    updateOfferService,
    changeOfferStatusService
};


















