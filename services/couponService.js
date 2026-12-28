const mongoose = require("mongoose");

const Coupon = require("../models/couponModel");

const ValidationError = require("../utils/validationError");
const { validateEmailChangeOtpSession } = require("./emailChangeService");



const validateCouponCode = (codeInput) => {
    if(typeof codeInput !=="string") {
        throw new ValidationError({code : "Coupon must be a string"});
    }
    
    const code = codeInput.trim().toUpperCase();
    
    if(!code) {
        throw new ValidationError({code : "Coupon must be required."});
        
    }
    
    
       if (code.length < 3 || code.length > 30) {
        throw new ValidationError({
            code: "Coupon code must contain 3 to 30 characters."
        });
    }
    
    
     if (!/^[A-Z0-9_-]+$/.test(code)) {
        throw new ValidationError({
            code: "Coupon code can contain only letters, numbers, hyphens and underscores."
        });
    }
    
    
    return code;
    
        
    
}


  const validateCouponCodeDiscount = (discountType , discountValueInput ) => {
    
    
  if(typeof discountType !== "string" || !["PERCENTAGE", "FIXED"].includes(discountType)) {
    
    throw new ValidationError( {discountType : "Choose a valid discount type"})
    
  }
    
    
       if (
        (typeof discountValueInput !== "number" &&
            typeof discountValueInput !== "string") ||
        (typeof discountValueInput === "string" &&
            !discountValueInput.trim())
    ) {
        throw new ValidationError({
            discountValue: "Discount value is required."
        });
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
    
    
    
    if (discountType === "PERCENTAGE" && discountValue > 100) {
        throw new ValidationError({
            discountValue: "Percentage discount cannot exceed 100%."
        });
    }

    
    
    let finalDiscountValue = discountValue;
    
    
     if (discountType === "FIXED") {
        finalDiscountValue = Math.round(discountValue * 100);
    }
    
    
     if (!Number.isSafeInteger(finalDiscountValue)) {
        throw new ValidationError({
            discountValue: "Fixed discount amount exceeds the allowed limit."
        });
    }
    
    
    return {discountType , discountValue : finalDiscountValue};
    

    
  };
  
  
  
  const validateCouponAmounts = (minimumPurchaseAmountInput, maximumDiscountAmountInput, discountType) => {
    
    
    
    
     if (
        (typeof minimumPurchaseAmountInput !== "number" &&
            typeof minimumPurchaseAmountInput !== "string") ||
        (typeof minimumPurchaseAmountInput === "string" &&
            !minimumPurchaseAmountInput.trim())
    ) {
        throw new ValidationError({
            minimumPurchaseAmount: "Minimum purchase amount is required."
        });
    }
    
    
    const minimumPurchaseAmountString = String(minimumPurchaseAmountInput).trim();
    
    
      if (!/^\d+(\.\d{1,2})?$/.test(minimumPurchaseAmountString)) {
        throw new ValidationError({
            minimumPurchaseAmount: "Enter a valid minimum purchase amount with a maximum of 2 decimal places."
        });
    }
    
    
        const minimumPurchaseAmount = Number(minimumPurchaseAmountString);
        
        
        if (
        !Number.isFinite(minimumPurchaseAmount) ||
        !Number.isSafeInteger(Math.round(minimumPurchaseAmount * 100))
    ) {
        throw new ValidationError({
            minimumPurchaseAmount: "Minimum purchase amount is outside the allowed range."
        });
    }

    
    
        const minimumPurchaseAmountInPaise = Math.round(minimumPurchaseAmount * 100);
    
    
  let maximumDiscountAmountInPaise = null;

const maximumDiscountAmountString =
    maximumDiscountAmountInput === undefined ||
    maximumDiscountAmountInput === null
        ? ""
        : String(maximumDiscountAmountInput).trim();

if (maximumDiscountAmountString !== "") {

    if (discountType === "FIXED") {
        throw new ValidationError({
            maximumDiscountAmount: "Maximum discount amount is only applicable to percentage coupons."
        });
    }

    if (!/^\d+(\.\d{1,2})?$/.test(maximumDiscountAmountString)) {
        throw new ValidationError({
            maximumDiscountAmount: "Enter a valid maximum discount amount with a maximum of 2 decimal places."
        });
    }

    const maximumDiscountAmount = Number(maximumDiscountAmountString);

    if (
        !Number.isFinite(maximumDiscountAmount) ||
        maximumDiscountAmount <= 0 ||
        !Number.isSafeInteger(Math.round(maximumDiscountAmount * 100))
    ) {
        throw new ValidationError({
            maximumDiscountAmount: "Maximum discount amount must be greater than zero and within the allowed range."
        });
    }

    maximumDiscountAmountInPaise =
        Math.round(maximumDiscountAmount * 100);
}

return {
    minimumPurchaseAmount: minimumPurchaseAmountInPaise,
    maximumDiscountAmount: maximumDiscountAmountInPaise
};


    
  };
  

  
  
const validateCouponDate = (startDateInput, endDateInput, validateStartDate = true , validateEndDate = true ) => {

    const validateDate = (dateInput, fieldName, isEndDate = false, checkPastDate = true) => {

        if (
            typeof dateInput !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())
        ) {
            throw new ValidationError({
                [fieldName]: "Enter a valid date in YYYY-MM-DD format."
            });
        }

        const date = dateInput.trim();
        const [year, month, day] = date.split("-").map(Number);

        const calendarDate = new Date(Date.UTC(year, month - 1, day));

        if (
            calendarDate.getUTCFullYear() !== year ||
            calendarDate.getUTCMonth() !== month - 1 ||
            calendarDate.getUTCDate() !== day
        ) {
            throw new ValidationError({
                [fieldName]: "Enter a valid calendar date."
            });
        }

        // Get today's date in Indian Standard Time
        const today = new Date().toLocaleDateString("en-CA", {
            timeZone: "Asia/Kolkata"
        });

        if (checkPastDate && date < today) {
            throw new ValidationError({
                [fieldName]: "Coupon date cannot be earlier than today."
            });
        }

        const time = isEndDate ? "23:59:59.999" : "00:00:00.000";

        return new Date(`${date}T${time}+05:30`);
    };

    const startDate = validateDate(startDateInput, "startDate", false , validateStartDate);
    const endDate = validateDate(endDateInput, "endDate", true , validateEndDate);

    if (endDate <= startDate) {
        throw new ValidationError({
            endDate: "Coupon expiry date must be later than its start date."
        });
    }

    return { startDate, endDate };
};

  
  
  
  

const validateCouponStatus = (isActiveInput) => {
    if(typeof isActiveInput !== "boolean") {
        throw new ValidationError({isActive : "Coupon must be either active or inactive"})
        
    }
    
    
    return isActiveInput;
}


const validateCouponUpdateFields = (updateData) => {
    
    if(!updateData || typeof updateData !== "object" || Array.isArray(updateData)) {
        throw new ValidationError({updateData : "Invalid coupon update data"});
    }
    
    const allowedFields = [ "code",
        "discountType",
        "discountValue",
        "minimumPurchaseAmount",
        "maximumDiscountAmount",
        "startDate",
        "endDate",
        "isActive"];
    
    
        const invalidFields = Object.keys(updateData).filter((field) => !allowedFields.includes(field));
        
           if (invalidFields.length > 0) {
        throw new ValidationError({
            updateData: `You cannot update these fields: ${invalidFields.join(", ")}.`
        });
    }

    
    
       if (Object.keys(updateData).length === 0) {
        throw new ValidationError({
            updateData: "At least one field is required to update the coupon."
        });
    }

    
    
    return updateData;
      
};



const prepareCouponForEdit = (coupon) => {

    return {  ...coupon,

        discountValue: coupon.discountType === "FIXED"
            ? coupon.discountValue / 100
            : coupon.discountValue,

        minimumPurchaseAmount: coupon.minimumPurchaseAmount / 100,

        maximumDiscountAmount: coupon.maximumDiscountAmount === null
            ? ""
            : coupon.maximumDiscountAmount / 100,

        startDate: coupon.startDate
            .toLocaleDateString("en-CA", {
                timeZone: "Asia/Kolkata"
            }),

        endDate: coupon.endDate
            .toLocaleDateString("en-CA", {
                timeZone: "Asia/Kolkata"
            })
    };

};




const createCouponService  = async(couponData) => {
    
    if(!couponData || typeof couponData !== "object" || Array.isArray (couponData)) {
        throw new ValidationError({coupon :"Invalid coupon details"});
        
    }
    
    
    
       const allowedFields = [
        "code",
        "discountType",
        "discountValue",
        "minimumPurchaseAmount",
        "maximumDiscountAmount",
        "startDate",
        "endDate",
        "isActive"
    ];
    
    const receivedFields = Object.keys(couponData);
    
    for(const field of receivedFields) {
        
        if(!allowedFields.includes(field)) {
            
            throw new ValidationError({[field] :"This field is not allowed."});
            
        }
        
    }
    
    
    const code = validateCouponCode(couponData.code);
    
    const {discountType , discountValue} = validateCouponCodeDiscount(couponData.discountType , couponData.discountValue);
    
    
    const {minimumPurchaseAmount , maximumDiscountAmount} = validateCouponAmounts(couponData.minimumPurchaseAmount , couponData.maximumDiscountAmount, discountType);
    
    
    const {startDate , endDate} = validateCouponDate(couponData.startDate, couponData.endDate);
    
    
    
    
    let isActive = true ;
    
    
    if(couponData.isActive !== undefined) {
        
          if (typeof couponData.isActive !== "boolean") {
            throw new ValidationError({
                isActive: "Coupon status must be true or false."
            });
        }
             
        isActive = couponData.isActive;
        
    }
    
    
    
    const existingCoupon = await Coupon.findOne({code}).select("_id").lean();
    
    if(existingCoupon) {
        throw new ValidationError({code :"This coupon code already exists"});
        
    }
    
    
    try {
        
        const coupon  = await Coupon.create({
            
             code,
            discountType,
            discountValue,
            minimumPurchaseAmount,
            maximumDiscountAmount,
            startDate,
            endDate,
            isActive
        });
        
        return coupon;
        
    
    } catch(error) {
        
        
         if (error.code === 11000 && error.keyPattern?.code) {
            throw new ValidationError({
                code: "This coupon code already exists."
            });
        }

        throw error;
        
        
    }
    
};


const getCouponService = async(query) => {
    
    if(!query || typeof query !== "object" || Array.isArray(query)) {
        throw new ValidationError({query : "Invalid coupon search parameters"})
        
    }
    
       const allowedFields = [
        "page",
        "limit",
        "search",
        "isActive",
        "discountType"
    ];
    
          const receivedFields = Object.keys(query);

          for(const field of receivedFields) {
            
            if(!allowedFields.includes(field)) {
                throw new ValidationError({[field]  :"This search parameter is not allowed"});
                
            }
        
          }
          
          
          // val page
          
          
          
          let page =1 ;
          
          
          if(query.page !== undefined) {
            
            
             if (
            (typeof query.page !== "string" && typeof query.page !== "number") ||
            (typeof query.page === "string" && !/^[1-9]\d*$/.test(query.page))
        ) {
            throw new ValidationError({
                page: "Page must be a valid positive integer."
            });
        }
        
        page = Number(query.page);
        
        
          if (!Number.isSafeInteger(page) || page < 1) {
            throw new ValidationError({
                page: "Page must be a valid positive integer."
            });
        }
    }
    
    
    
    // val limit 
    
    
    let limit = 10;
    
    
    if(query.limit !== undefined) {
        
           if (
            (typeof query.limit !== "string" && typeof query.limit !== "number") ||
            (typeof query.limit === "string" && !/^[1-9]\d*$/.test(query.limit))
        ) {
            throw new ValidationError({
                limit: "Limit must be a valid positive integer."
            });
        }
    
          limit = Number (query.limit);  
          
          
           if (
            !Number.isSafeInteger(limit) ||
            limit < 1 ||
            limit > 50
        ) {
            throw new ValidationError({
                limit: "Limit must be between 1 and 50."
            });
        }
          
    
            
          };
          
          
    // filter 
    
    
    
    const filter = {};
    
    //search by coupon
    
    if(query.search !== undefined)  {
        
         if (typeof query.search !== "string") {
            throw new ValidationError({
                search: "Search must be a string."
            });
        }
        
    const search = query.search.trim();    
    
       if (search.length > 30) {
            throw new ValidationError({
                search: "Search cannot exceed 30 characters."
            });
        }
        
        
        if(search) {
            
            const escapedSearch = search.replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&" 
            );
            
            filter.code = {$regex :escapedSearch , $options : "i"}
            
        }
       
        
    };
    
    
    // filter by status
    if(query.isActive !== undefined && query.isActive !== "") {
        
        
        if (
            query.isActive !== "true" &&
            query.isActive !== "false"
        ) {
            throw new ValidationError({
                isActive: "Choose a valid coupon status."
            });
        }
        
                filter.isActive = query.isActive === "true";

        
    }
    
    
    
    
    //filter by dis type
    
    
    if(query.discountType !== undefined && query.discountType !== "") {
        
         if (!["PERCENTAGE", "FIXED"].includes(query.discountType)) {
            throw new ValidationError({
                discountType: "Choose a valid discount type."
            });
        }
        
                filter.discountType = query.discountType;        
        
    }
    
    // pagination
    
    
    const skip = (page -1) * limit;
    
      if (!Number.isSafeInteger(skip)) {
        throw new ValidationError({
            page: "Requested page is too large."
        });
    }
    
    
    const [ coupons , totalCoupons] = await Promise.all([
        
        Coupon.find(filter)
        .sort({createdAt : -1 , _id: -1})
        .skip(skip)
        .limit(limit)
        .lean(),
        
        
        Coupon.countDocuments(filter)
        
    ]);
    
    
    
    const totalPages = Math.ceil(totalCoupons / limit);
    
    return {
        coupons ,
        pagination : { totalCoupons , currentPage : page ,
            totalPages, limit
        }
        
        
    }

    
};


const getCouponByIdService  = async(couponId) => {
    
      if (
        typeof couponId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(couponId.trim()) ||
        !mongoose.isValidObjectId(couponId.trim())
    ) {
        throw new ValidationError({
            couponId: "Invalid coupon ID."
        });
    }
    
    const coupon = await Coupon.findById(couponId.trim())
                   .lean();
                   
                   
     if(!coupon) {
        throw new ValidationError({couponId : "Coupon not found"})
     }              
       
     
     return coupon;
    
 
    
};



const updateCouponService = async(couponId , updateData) => {
    
    validateCouponUpdateFields (updateData);
    
    
     if (
        typeof couponId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(couponId.trim()) ||
        !mongoose.isValidObjectId(couponId.trim())
    ) {
        throw new ValidationError({
            couponId: "Invalid coupon ID."
        });
    }
    
    
    
    const coupon = await Coupon.findById(couponId.trim());
    
    
     if (!coupon) {
        throw new ValidationError({
            couponId: "Coupon not found."
        });
    }
    
    
    let code = coupon.code;
    
     if (updateData.code !== undefined) {
        code = validateCouponCode(updateData.code);
    }
    
    

    
    const discountType = updateData.discountType !== undefined ? updateData.discountType : coupon.discountType;
    
    
    if(updateData.discountType !== undefined && !["PERCENTAGE" ,"FIXED"].includes(updateData.discountType)) {
        
        throw new ValidationError({discountType : "Choose a valid discount type"});
        
    } 
    
    let discountValue = coupon.discountValue;
    
    
      if (updateData.discountType !== undefined &&
        updateData.discountType !== coupon.discountType &&
        updateData.discountValue === undefined) {

        throw new ValidationError({
            discountValue: "Discount value is required when changing the discount type."
        });
    }
    
    
    
    
    
    if(updateData.discountValue !== undefined) {
        
        const validatedDiscount = validateCouponCodeDiscount(discountType , updateData.discountValue);
        
        discountValue = validatedDiscount.discountValue;
        
        
    }
    
    
    
    const minimumPurchaseAmountInput = updateData.minimumPurchaseAmount !== undefined ? updateData.minimumPurchaseAmount : coupon.minimumPurchaseAmount / 100 ;
    
    
    const maximumDiscountAmountInput = discountType === "FIXED" ? null :
    
    
    updateData.maximumDiscountAmount !== undefined ? updateData.maximumDiscountAmount : coupon.maximumDiscountAmount === null ? null: coupon.maximumDiscountAmount / 100;
    
    
    
    
    
     const {minimumPurchaseAmount , maximumDiscountAmount } = validateCouponAmounts (minimumPurchaseAmountInput , maximumDiscountAmountInput,  discountType);
     
     
      
    
 let startDate = coupon.startDate;
let endDate = coupon.endDate;

const existingStartDate = coupon.startDate.toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata"
});

const existingEndDate = coupon.endDate.toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata"
});

const startDateInput = updateData.startDate !== undefined
    ? updateData.startDate
    : existingStartDate;

const endDateInput = updateData.endDate !== undefined
    ? updateData.endDate
    : existingEndDate;

const startDateChanged = startDateInput !== existingStartDate;
const endDateChanged = endDateInput !== existingEndDate;

if (startDateChanged || endDateChanged) {

    const validatedDates = validateCouponDate(
        startDateInput,
        endDateInput,
        startDateChanged,
        endDateChanged
    );

    startDate = validatedDates.startDate;
    endDate = validatedDates.endDate;
}
     

    
    
    let isActive = coupon.isActive ;
    
    if (updateData.isActive !== undefined) {
        isActive = validateCouponStatus(updateData.isActive);
    }
    
    
    
     if(isActive && !coupon.isActive) {
        
        const now = new Date();
        
        if(coupon.endDate < now) {
            
            throw new ValidationError({isActive : "An expired coupon cannot be reactivated . Extend its expiry date first"});
            
        }
        
    }
    
    
    if(code !== coupon.code) {
        
        
        const existingCoupon = await Coupon.findOne({code  , _id: {$ne : coupon._id}})
        .select("_id").lean();
        
        
        if(existingCoupon) {
            
            throw new ValidationError({code : "This coupon already exists"});
            
        }

        
    };
    
   
     coupon.code = code;
    coupon.discountType = discountType;
    coupon.discountValue = discountValue;
    coupon.minimumPurchaseAmount = minimumPurchaseAmount;
    coupon.maximumDiscountAmount = maximumDiscountAmount;
    coupon.startDate = startDate;
    coupon.endDate = endDate;
    coupon.isActive = isActive;


    try {

        await coupon.save();

        return coupon;

    } catch (error) {

        if (error.code === 11000 && error.keyPattern?.code) {
            throw new ValidationError({
                code: "This coupon code already exists."
            });
        }

        throw error;

    }
    

    
}



const deactivateCouponService = async(couponId) => {
    
      if (
        typeof couponId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(couponId.trim()) ||
        !mongoose.isValidObjectId(couponId.trim())
    ) {
        throw new ValidationError({
            couponId: "Invalid coupon ID."
        });
    }

    
    const coupon = await Coupon.findById(couponId.trim());
    
    
    if(!coupon) {
        throw new ValidationError({couponId :"Coupon not found"});
    }
    
    if(!coupon.isActive) {
        
        return coupon;
    }
    
    coupon.isActive = false;
    
    await coupon.save();
    
    return coupon;
    
};



const applyCouponService = async(couponCodeInput , cartItems) => {
    
    const code = validateCouponCode(couponCodeInput);
    
    
       if (!Array.isArray(cartItems) || cartItems.length === 0) {
        throw new ValidationError({
            cart: "Your cart is empty."
        });
    }
    
    
    const now = new Date();
    
    const coupon = await Coupon.findOne({code , isActive : true , startDate: {$lte : now} , endDate :{$gte : now}})
                                                .lean()
                                                
        if(!coupon) {
            throw new ValidationError({code : "This coupon is invalid , inactive or expired"})
        }
        
        
        if (
    coupon.discountType === "PERCENTAGE" &&
    (
        !Number.isFinite(coupon.discountValue) ||
        coupon.discountValue <= 0 ||
        coupon.discountValue > 100 ||
        !/^\d+(\.\d{1,2})?$/.test(coupon.discountValue.toString())
    )
) {
    throw new ValidationError({
        coupon: "Invalid percentage coupon configuration."
    });
}



        
        let eligibleSubtotalInPaise = 0;
        let maximumCouponDiscountInPaise = 0;
        
        
        for(const item of cartItems) {
            
            if (
            !item ||
            typeof item !== "object" ||
            !Number.isSafeInteger(item.quantity) ||
            item.quantity <= 0 ||
            !Number.isSafeInteger(item.finalPricePaise) ||
            item.finalPricePaise <= 0 ||
            !Number.isSafeInteger(item.minimumSellingPricePaise) ||
            item.minimumSellingPricePaise < 0 ||
            item.minimumSellingPricePaise > item.finalPricePaise
        ) {
            throw new ValidationError({
                cart: "Invalid product pricing found. Please refresh your cart."
            });
        }
            
            const itemSubtotalInPaise = item.finalPricePaise * item.quantity;
            
            const itemMaximumDiscountInPaise = (item.finalPricePaise - item.minimumSellingPricePaise) * item.quantity;
            
               if (
            !Number.isSafeInteger(itemSubtotalInPaise) ||
            !Number.isSafeInteger(itemMaximumDiscountInPaise)
        ) {
            throw new ValidationError({
                amount: "Product amount exceeds the allowed limit."
            });
        }
        
        
        eligibleSubtotalInPaise += itemSubtotalInPaise;
        
        maximumCouponDiscountInPaise += itemMaximumDiscountInPaise;
        
        
         if (
            !Number.isSafeInteger(eligibleSubtotalInPaise) ||
            !Number.isSafeInteger(maximumCouponDiscountInPaise)
        ) {
            throw new ValidationError({
                amount: "Cart amount exceeds the allowed limit."
            });
        }
        
            
        }
        
        
        if(eligibleSubtotalInPaise < coupon.minimumPurchaseAmount) {
            throw new ValidationError({code  :`You need to purchase atleast ${(coupon.minimumPurchaseAmount/100).toFixed(2)} to use this coupon`});
        }
        
        
        let couponDiscountInPaise = 0;
        
        if(coupon.discountType === "PERCENTAGE") {
            
            const percentageParts = coupon.discountValue.toString().split(".");
            
            
             const percentageInBasisPoints = Number(percentageParts[0] + (percentageParts[1] || "").padEnd(2, "0"));
             
             
             const calculatedDiscount = (BigInt(eligibleSubtotalInPaise) * BigInt(percentageInBasisPoints) + 5000n  ) / 10000n;
             
             couponDiscountInPaise = Number(calculatedDiscount);
             
             
             
             if (!Number.isSafeInteger(couponDiscountInPaise)) {
    throw new ValidationError({
        amount: "Coupon discount exceeds the allowed limit."
    });
}
             
             // apply maximum discount
             
             
             if(coupon.maximumDiscountAmount !== null) {
                couponDiscountInPaise = Math.min(couponDiscountInPaise,coupon.maximumDiscountAmount);
                
             }
             
             

        } else if(coupon.discountType === "FIXED") {
            
            
            
             if (!Number.isSafeInteger(coupon.discountValue)) {
            throw new ValidationError({
                coupon: "Invalid fixed coupon discount."
            });
        }
        
            couponDiscountInPaise = coupon.discountValue;
            
            
        } else {
            
            throw new ValidationError({coupon : "Invalid coupon discount type"});
        
        }
        
        // coupon cannot dis more than eligib subtotal
        
        couponDiscountInPaise = Math.min(couponDiscountInPaise , eligibleSubtotalInPaise);
        
        
        
    
        if(couponDiscountInPaise > maximumCouponDiscountInPaise) {
            
            throw new ValidationError({code : "This coupon discount exceeds the maximum allowed discount for your cart"});
            
        }
        
        
        
          if (
        !Number.isSafeInteger(couponDiscountInPaise) ||
        couponDiscountInPaise <= 0
    ) {
        throw new ValidationError({
            coupon: "Invalid coupon discount calculated."
        });
    }
    
    
     return {
        couponId: coupon._id,
        couponCode: coupon.code,
        discountType: coupon.discountType,
        couponDiscountInPaise,
        eligibleSubtotalInPaise
    };
    
   
    
}



const allocateCouponDiscountService = (cartItems , couponDiscountInPaise) => {
    
    
      if (
        !Array.isArray(cartItems) ||
        cartItems.length === 0 ||
        !Number.isSafeInteger(couponDiscountInPaise) ||
        couponDiscountInPaise <= 0
    ) {
        throw new ValidationError({
            coupon: "Invalid coupon allocation details."
        });
    }
    
    
    let totalCartAmountInPaise = 0;
    let totalAvailableDiscountInPaise = 0;
    
    
    const allocatedItems = cartItems.map(item => {
        
        
        
         if (
            !item ||
            typeof item !== "object" ||
            Array.isArray(item) ||
            !mongoose.isValidObjectId(item._id) ||
            !Number.isSafeInteger(item.quantity) ||
            item.quantity <= 0 ||
            !Number.isSafeInteger(item.finalPricePaise) ||
            item.finalPricePaise <= 0 ||
            !Number.isSafeInteger(item.minimumSellingPricePaise) ||
            item.minimumSellingPricePaise < 0 ||
            item.minimumSellingPricePaise > item.finalPricePaise
        ) {
            throw new ValidationError({
                cart: "Invalid product details found."
            });
        }
        
        
        const itemTotalInPaise = item.finalPricePaise * item.quantity;
        
        const maximumDiscountInPaise = (item.finalPricePaise - item.minimumSellingPricePaise) * item.quantity;
        
        
          if (
            !Number.isSafeInteger(itemTotalInPaise) ||
            !Number.isSafeInteger(maximumDiscountInPaise)
        ) {
            throw new ValidationError({
                amount: "Product amount exceeds the allowed limit."
            });
        }
        
        
        totalCartAmountInPaise += itemTotalInPaise;
        
        
        totalAvailableDiscountInPaise += maximumDiscountInPaise;
        
        return { cartItemId : item._id.toString() ,
            itemTotalInPaise , maximumDiscountInPaise , couponDiscountInPaise : 0
        };
        
        
      
    } );
    
    
        if (
        !Number.isSafeInteger(totalCartAmountInPaise) ||
        !Number.isSafeInteger(totalAvailableDiscountInPaise)
    ) {
        throw new ValidationError({
            amount: "Cart amount exceeds the allowed limit."
        });
    }
    
    
    
      if (couponDiscountInPaise > totalAvailableDiscountInPaise) {
        throw new ValidationError({
            coupon: "Coupon discount exceeds the available discount capacity."
        });
    }
    
    
    
    let remainingDiscountInPaise = couponDiscountInPaise ;
    
    
    // distribute the coupon discount 
    
    for(const item of allocatedItems) {
        
         if (remainingDiscountInPaise === 0) {
            break;
        }

        if (item.maximumDiscountInPaise === 0) {
            continue;
        }
        
        
        const proportionalDiscount = Number((BigInt(couponDiscountInPaise) * BigInt(item.itemTotalInPaise)) / BigInt(totalCartAmountInPaise));
        
        const availableDiscount = item.maximumDiscountInPaise;
        
        const allocatedDiscount = Math.min(proportionalDiscount , availableDiscount , remainingDiscountInPaise);
        
        
        item.couponDiscountInPaise = allocatedDiscount;

        remainingDiscountInPaise -= allocatedDiscount;
        
        
    }
    
    
    
    // allcate remaining paisa
    
    
    for(const item of allocatedItems) {
        
        if(remainingDiscountInPaise === 0) {
            
            break;
        }
        
    const remainingCapacity =  item.maximumDiscountInPaise - item.couponDiscountInPaise;
    
    const additionalDiscount = Math.min(remainingCapacity , remainingDiscountInPaise);
    
        
    
     item.couponDiscountInPaise += additionalDiscount;

        remainingDiscountInPaise -= additionalDiscount;
        
        
        
    }
    
    
    if(remainingDiscountInPaise !==0) {
        throw new ValidationError({coupon :"Unable to allocate the complete coupon discount"})
        
    }
    
    
    return new Map(allocatedItems.map(item => [item.cartItemId,item.couponDiscountInPaise]));
    
    
};



const getAvailableCouponsService = async (cartItems) => {
    
     if (!Array.isArray(cartItems) || cartItems.length === 0) {
        throw new ValidationError({
            cart: "Your cart is empty."
        });
    }
    
    
    
    let eligibleSubtotalInPaise = 0;
    let maximumCouponDiscountInPaise = 0;
    
    
    for(const item of  cartItems) {
        
          if (
            !item ||
            typeof item !== "object" ||
            !Number.isSafeInteger(item.quantity) ||
            item.quantity <= 0 ||
            !Number.isSafeInteger(item.finalPricePaise) ||
            item.finalPricePaise <= 0 ||
            !Number.isSafeInteger(item.minimumSellingPricePaise) ||
            item.minimumSellingPricePaise < 0 ||
            item.minimumSellingPricePaise > item.finalPricePaise
        ) {
            throw new ValidationError({
                cart: "Invalid product pricing found. Please refresh your cart."
            });
        }
        
        
        const itemSubtotalInPaise = item.finalPricePaise * item.quantity;
        
        const itemMaximumDiscountInPaise = (item.finalPricePaise - item.minimumSellingPricePaise) *    item.quantity; 
        
          if (
            !Number.isSafeInteger(itemSubtotalInPaise) ||
            !Number.isSafeInteger(itemMaximumDiscountInPaise)
        ) {
            throw new ValidationError({
                amount: "Product amount exceeds the allowed limit."
            });
        }
        
        
        eligibleSubtotalInPaise += itemSubtotalInPaise;
        
        maximumCouponDiscountInPaise += itemMaximumDiscountInPaise;
        
        
        
          if (
            !Number.isSafeInteger(eligibleSubtotalInPaise) ||
            !Number.isSafeInteger(maximumCouponDiscountInPaise)
        ) {
            throw new ValidationError({
                amount: "Cart amount exceeds the allowed limit."
            });
        }
 
    }
    
    const now = new Date();
    
    const coupons = await Coupon.find(
        {
            isActive : true ,
            startDate : {$lte : now} ,
            endDate: {$gte : now} ,
            minimumPurchaseAmount: {$lte : eligibleSubtotalInPaise}
        
        })
        .select( "_id code discountType discountValue minimumPurchaseAmount maximumDiscountAmount startDate endDate")
        .sort({createdAt : -1 , _id : -1})
        .lean() ;
        
        
        const availableCoupons = [];
        
        
        
    for (const coupon of coupons) {

        let couponDiscountInPaise = 0;

        if (coupon.discountType === "PERCENTAGE" && ( !Number.isFinite(coupon.discountValue) ||
   coupon.discountValue <= 0 ||coupon.discountValue > 100 ||!/^\d+(\.\d{1,2})?$/.test(coupon.discountValue.toString() )
            )
        ) {
            throw new ValidationError({
                coupon: "Invalid percentage coupon configuration."
            });
        }
        
         if (coupon.discountType === "PERCENTAGE") {

            const percentageParts = coupon.discountValue.toString().split(".");

            const percentageInBasisPoints = Number(percentageParts[0] +(percentageParts[1] || "").padEnd(2, "0"));

    
            
            
             const calculatedDiscount = (  BigInt(eligibleSubtotalInPaise) *  BigInt(percentageInBasisPoints) +  5000n ) / 10000n;
   
             couponDiscountInPaise = Number(calculatedDiscount);
             
              if (!Number.isSafeInteger(couponDiscountInPaise)) {
                throw new ValidationError({
                    amount: "Coupon discount exceeds the allowed limit."
                });
            }

            
               if (coupon.maximumDiscountAmount !== null) {
                couponDiscountInPaise = Math.min( couponDiscountInPaise, coupon.maximumDiscountAmount    );
            }
             
             
             
    } else if(coupon.discountType === "FIXED") {
        
        
         if (
                !Number.isSafeInteger(coupon.discountValue) ||
                coupon.discountValue <= 0
            ) {
                throw new ValidationError({
                    coupon: "Invalid fixed coupon discount."
                });
            }
            
            
            couponDiscountInPaise = coupon.discountValue;
            
        
    } else {
        
        throw new ValidationError({coupon : "Invalid coupon discount type"})
        
    }
    
    couponDiscountInPaise = Math.min(couponDiscountInPaise , eligibleSubtotalInPaise);
    
    
    //dont display coupons exceed product proice limit
    if(couponDiscountInPaise <= 0 || couponDiscountInPaise > maximumCouponDiscountInPaise) {
        continue;
        
    }
    
    
    availableCoupons.push({
        
         couponId: coupon._id,
            code: coupon.code,
            discountType: coupon.discountType,
            discountValue: coupon.discountValue,
            minimumPurchaseAmount: coupon.minimumPurchaseAmount,
            maximumDiscountAmount: coupon.maximumDiscountAmount,
            couponDiscountInPaise
    
    });
    
}

     return {eligibleSubtotalInPaise , availableCoupons}
    
    
    


} ;






module.exports = {
    createCouponService,
    getCouponService,
    getCouponByIdService,
    updateCouponService,
    deactivateCouponService,
prepareCouponForEdit , 
validateCouponCode ,
applyCouponService,
allocateCouponDiscountService ,
getAvailableCouponsService
};