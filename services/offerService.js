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
    
    
    if(discountType === "PERCENTAGE" && discountValue > 99) {
        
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
    
    
    
    
     const allowedFields = [ "name", "offerType" , "productId", "categoryId" , "discountType" , "discountValue" , "startDate", "endDate", "totalUsageLimit" ,"isActive"];
     
     const receivedFields = Object.keys(offerData);
     
     for(const field of receivedFields) {
        if(!allowedFields.includes(field)) {
            throw  new ValidationError({[field] : "This field is not allowed"})
        }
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
    
    
    let totalUsageLimit = null;
    
    
    if(offerData.totalUsageLimit !== undefined && offerData.totalUsageLimit !== null && offerData.totalUsageLimit !== "") {
        
        
                const usageLimitInput = offerData.totalUsageLimit;
                
                
             if (
        (typeof usageLimitInput !== "number" &&
            typeof usageLimitInput !== "string") ||
        (typeof usageLimitInput === "string" &&
            !/^[1-9]\d*$/.test(usageLimitInput.trim()))
    ) {
        throw new ValidationError({
            totalUsageLimit: "Usage limit must be a positive whole number."
        });
    }
    
    
    totalUsageLimit = Number(usageLimitInput);
    
    
    if(!Number.isSafeInteger(totalUsageLimit) || totalUsageLimit <1) {
        throw new ValidationError({totalUsageLimit : "Usage limit must be a positive whole number."})
    }
    
                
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
        discountType , discountValue , totalUsageLimit ,
        startDate , endDate ,
        isActive
    });
    
    return offer;
    
    };
    
   
  





const getOfferService = async(query) => {
    
    if(!query || typeof query !== "object" || Array.isArray(query)) {
        throw new ValidationError({query : "Invalid offer search parameters"})
    }
    
    
    const allowedFields = ["page","limit", "search","offerType","isActive"];
    
    const receivedFields = Object.keys(query);
    
    for(const field of receivedFields) {
        if(!allowedFields.includes(field)) {
            throw new ValidationError({[field] : "This search parameter is not allowed."})
        }
    }
    
    
    // validate the page
    let page = 1;
    if(query.page !== undefined) {
        if ((typeof query.page !== "string" && typeof query.page !=="number") || (typeof query.page === "string" &&  !/^[1-9]\d*$/.test(query.page))) {
            throw new ValidationError({page :"Page must be a valid positive integer."});
        }
    
    
    page = Number(query.page);
    
    
      if (!Number.isSafeInteger(page) || page < 1) {
            throw new ValidationError({
                page: "Page must be a valid positive integer."
            });
        }
        
    }
    
    
    // validate the limit
    
    let limit = 10;
    
    
    if(query.limit !== undefined) {
        if( (typeof query.limit !== "string" && typeof query.limit !== "number") || (typeof query.limit === "string" &&  !/^[1-9]\d*$/.test(query.limit) )) {
            throw new ValidationError ({limit : "Limit must be a valid postive integer."});
        }
        
        limit = Number(query.limit);
        
        
         if (
            !Number.isSafeInteger(limit) ||
            limit < 1 ||
            limit > 50
        ) {
            throw new ValidationError({
                limit: "Limit must be between 1 and 50."
            });
        }
        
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



// cal the pagination
const skip =  (page -1) * limit;

if(!Number.isSafeInteger(skip)) {
    throw new Error({page: "Requested page is too large"});
    
}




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

return{offers , pagination : 
    { totalOffers,currentPage : page,totalPages,limit}
};  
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
    
    const allowedFields = ["name" , "offerType", "productId", "categoryId" ,"discountType", "discountValue" ,"startDate", "endDate" , "isActive", "totalUsageLimit"];
    
    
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
    
    
    
    
    let totalUsageLimit = offer.totalUsageLimit;
    
    if(updateData.totalUsageLimit !== undefined) {
        
        if(updateData.totalUsageLimit === null || updateData.totalUsageLimit === "") {
            totalUsageLimit = null;
        }
         
     else {
        const usageLimitInput = updateData.totalUsageLimit;
        
        if(
            (typeof usageLimitInput !== "number" && typeof usageLimitInput !== "string") || (typeof usageLimitInput === "string" &&  !/^[1-9]\d*$/.test(usageLimitInput.trim())) ) {
                
                throw new ValidationError({ totalUsageLimit : "Usage limit must be a positive whole number."})
            
            }
            
            totalUsageLimit = Number(usageLimitInput);
            
            if(!Number.isSafeInteger(totalUsageLimit) || totalUsageLimit <1) {
                throw new ValidationError({totalUsageLimit : "Usage limit must be a postive whole number."})
            }
        
    }
    
    const currentUsage = offer.usedCount  + offer.reservedCount;
    
     if(totalUsageLimit !== null && totalUsageLimit < currentUsage) {
        
        throw new ValidationError({totalUsageLimit : `Usage limit cannot be less than the ${currentUsage} already used or reserved.`});
     }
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
    
    
    
    
      // Apply updated values
    offer.offerType = offerType;
    offer.productId = productId;
    offer.categoryId = categoryId;
    offer.discountType = discountType;
    offer.discountValue = discountValue;
    offer.totalUsageLimit = totalUsageLimit;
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
    
    
    
    if(offer.isActive === isActive) {
        return offer;
    }
    
    
    if(isActive) {
        const currentDate = new Date();
        
        if(currentDate <offer.startDate) {
            
            throw new ValidationError({isActive : "This offer cannot be activated before its startDate."});
            
        }     
        
        if(currentDate > offer.endDate) {
            throw new ValidationError({isActive : "This offer has expired.Extend the end date before activating it"});
        }
        
        await validateOfferTargetAvailability(offer.offerType , offer.productId?.toString(), offer.categoryId?.toString());
        
        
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


















