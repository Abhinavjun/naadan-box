const offerService = require("../services/offerService");

const getOffers = async (req,res,next) => {
    try {
        const result = await offerService.getOfferService(req.query)
        
           return res.status (200).json({success:  true ,
        message : "Offers fetched successfully",
        data : result
        
    });
    
    
    } catch (error) {
        return next(error);
    }
    
 
};



const getOfferById = async(req,res,next) => {
 
    try {
 const offerId = req.params.offerId
         
    const offer = await offerService.getOfferByIdService(offerId);
    return res.status (200).json({
        success : true,
        message :"Offer fetched successfully",
        data :offer
    });    
        
    } catch(error) {
        return next(error);
    }
};




const createOffer = async(req,res,next) => {
 try {
    const offerData = req.body;
    const offer = await offerService.createOfferService(offerData);
    
    return res.status (201).json({
        success: true , message: "Offer created successfully" ,
        data : offer
    });
     
 } catch(error) {
    return next(error);
 }
    
};





const updateOffer = async(req,res,next) => {
    try {
        const offerId = req.params.offerId;
        
        const updateData = req.body;
        
        const offer = await offerService.updateOfferService(offerId , updateData);
        
        return res.status(200).json({success: true ,
            message : "Offer updated successfully" ,
            data : offer
        });
        
        
    } catch (error) {
        return next(error);
    }
    
};


const changeOfferStatus = async(req,res,next) => {
    
    try {
        const offerId = req.params.offerId;
        const isActive = req.body.isActive;
        
        const offer = await offerService.changeOfferStatusService(offerId, isActive);
        
        return res.status (200).json({success : true ,
            message : "Offer status updated successfully",
            data : offer
        });
        
    } catch (error) {
        return next(error);
    }
    
};



module.exports ={getOffers , getOfferById , createOffer , updateOffer , changeOfferStatus};

