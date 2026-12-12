const mongoose = require("mongoose");

const Offer = require("../models/offerModel");
const OfferUsage = require("../models/offerUsageModel");
const Order = require("../models/orderModel");

const ValidationError = require("../utils/validationError");



const reserveOfferUsageService = async(offerId, userId, orderId, session) => {
    
  
    
      if (
        !mongoose.Types.ObjectId.isValid(offerId) ||
        !mongoose.Types.ObjectId.isValid(userId) ||
        !mongoose.Types.ObjectId.isValid(orderId)
    ) {
        throw new ValidationError({
            offer: "Invalid offer usage information."
        });
    }
    
    
    
    
    
     if (
        !session ||
        typeof session.inTransaction !== "function" ||
        !session.inTransaction()
    ) {
        throw new Error(
            "An active transaction session is required for offer reservation."
        );
    }

    
    
    
      // Convert IDs into ObjectId values.
    const offerObjectId = new mongoose.Types.ObjectId(offerId);
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const orderObjectId = new mongoose.Types.ObjectId(orderId);
    
    
    
    
    
    
    const order = await Order.findOne({_id:orderObjectId , userId : userObjectId})
    
    .select("_id")
    .session(session)
    .lean()
    
    
    if(!order) {
        throw new ValidationError ({order : "Order not found"})
    }
    
    
    const existingUsage = await OfferUsage.findOne({offerId : offerObjectId , orderId : orderObjectId })
                        
                .session(session) .lean();
    
                if(existingUsage) {
                    if(existingUsage.status === "RESERVED" || existingUsage.status === "CONSUMED") {
                        
                        return existingUsage;
                        
                    }
                    
                    throw new ValidationError ({offer : "This offer usage has already been released"})
                    
                };
                
                
                
     const currentDate = new Date();
     
     const offer = await Offer.findOne({ _id: offerObjectId , isActive : true ,
        
        startDate : {$lte : currentDate} , endDate : {$gte : currentDate}
     })
     
     .select("perCustomerUsageLimit totalUsageLimit")
     .session(session)
     .lean();
     
     
     if(!offer) {
        throw new ValidationError({offer : "This offer is no longer available."})
     }
     
     
     if(offer.perCustomerUsageLimit !== null) {
        
        const customerUsageCount = await OfferUsage.countDocuments({offerId : offerObjectId,
            
            userId :userObjectId, status : {$in : ["RESERVED", "CONSUMED" ]}
        })
        .session(session);
        
        
        if(customerUsageCount >= offer.perCustomerUsageLimit) {
            throw new ValidationError({offer : "You have reached the usage limit for this offer"});
            
        }
        
    }
        
        const updatedOffer = await Offer.findOneAndUpdate ({ 
            
            _id: offerObjectId,
            isActive : true ,
            startDate : {$lte : currentDate},
            endDate :{$gte : currentDate},
            
            
            $or : [  
                
                {totalUsageLimit : null},
                
                {$expr : { $lt : 
                    
                    
                    [{$add :
                        
                         [{$ifNull : ["$usedCount", 0]},
                    
                     {$ifNull : ["$reservedCount", 0]}
                      
                ]},
            
            "$totalUsageLimit"
            
            
            ]
                    
                }}
                   
            ]
            
                
            
        },  {$inc : {reservedCount : 1}} ,
    
    {new : true , session});
        
    
    
    if(!updatedOffer) {
        throw new ValidationError({offer : "This offer has reached its usage limit or no longer available"});
    }
        
        
    const [offerUsage] = await OfferUsage.create([{
        
        offerId : offerObjectId ,
        userId : userObjectId ,
        orderId : orderObjectId ,
        status : "RESERVED",
        reservedAt : new Date()
        
        
        
    }],
    
    {session}


);

return offerUsage
    
        
};


const consumeOfferUsageService = async(offerUsageId , session) => {
    
    if(!mongoose.Types.ObjectId.isValid(offerUsageId)) {
        throw new ValidationError({offer : "Invalid offer usage information"})
        
    }
    
    if(!session || typeof session.inTransaction !== "function" || !session.inTransaction()) {
        throw new Error("An active transaction session is required for offer consumption.");
    }
    
    const usageObjectId = new mongoose.Types.ObjectId(offerUsageId);
    
    const offerUsage = await OfferUsage.findById(usageObjectId).session(session);
    
    if(!offerUsage) {
        throw new ValidationError ({offer : "Offer usage record not found"});
    }
    
    if(offerUsage.status === "CONSUMED") {
         return offerUsage;
    }
    
 if(offerUsage.status === "RELEASED") {
    throw new ValidationError({offer: "Released offer usage cannot be consumed"});
 }   
 
 
 const updatedUsage = await OfferUsage.findOneAndUpdate(
    {_id:usageObjectId ,
      status : "RESERVED",
       }  ,
       
       {  $set : {  status :"CONSUMED" ,
        consumedAt : new Date()
       }
    },
    
    { new : true , runValidators : true, session}

);


if(!updatedUsage) {
    
    throw new ValidationError({offer : "Offer usage could not be consumed."});
}


const updatedOffer = await Offer.findOneAndUpdate(
    {
        _id: updatedUsage.offerId, 
        reservedCount : {$gte : 1}
    },

 { $inc :
    
    
    {reservedCount : -1 , usedCount: 1}

},

{ new : true , session}

);

if(!updatedOffer) {
    throw new Error("Offer usage counters could not be updated.")
}
    

return updatedUsage;
    
};


const releaseOfferUsageService = async(offerUsageId, session) => {
    
    
       if (!mongoose.Types.ObjectId.isValid(offerUsageId)) {
        throw new ValidationError({
            offer: "Invalid offer usage information."
        });
    }
    
    
    
      if (
        !session ||
        typeof session.inTransaction !== "function" ||
        !session.inTransaction()
    ) {
        throw new Error(
            "An active transaction session is required for offer release."
        );
    }

    
    const usageObjectId = new mongoose.Types.ObjectId(offerUsageId);
    
    
    const offerUsage = await OfferUsage.findById(usageObjectId) .session(session);
    
    
    if(!offerUsage) {
        throw new ValidationError ({offer : "Offer usuage record not found."});
    }
    
    
    if(offerUsage.status === "RELEASED") {
        return offerUsage;
    }
    
    if(offerUsage.status === "CONSUMED") {
        throw new ValidationError({offer : "Consumed offer usage cannot be released."});
    }
    
    
    const updatedUsage = await OfferUsage.findOneAndUpdate(
        {
            _id: usageObjectId ,
            status : "RESERVED"
            
        },
        
        {   $set : {
            status :"RELEASED" ,
            releasedAt : new Date()
        } 
    },
    { new : true , runValidators : true , session}
    
 
        
    );
    
    
    if(!updatedUsage) {
        throw new ValidationError({offer : "Offer usage could not be released"});
    }
    
    
    const updatedOffer = await Offer.findOneAndUpdate( {
         _id:updatedUsage.offerId,
        reservedCount: {$gte :1}
        
        
    },

{$inc : {
    reservedCount : -1
}

},

{ new : true , session}

);



if(!updatedOffer) {
    throw new Error("Offer usage counters could not be updated.")
}
    
    return updatedUsage;
    
    
};




module.exports = {
    reserveOfferUsageService,
    consumeOfferUsageService,
    releaseOfferUsageService
};  


    
    
    
