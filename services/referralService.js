const crypto = require("crypto");
const User = require("../models/userModel");

const mongoose = require("mongoose");
const Referral = require("../models/referralModel");
const { creditWalletService } = require("./walletService");

const ValidationError = require("../utils/validationError");


const generateReferralCode = async() => {
    
    let referralCode ;

    
    do {
        
        const randomCode = crypto.randomBytes(4)
                           .toString("hex")
                           .slice(0,6)
                           .toUpperCase();
                           
                           
           referralCode = `NAADAN-${randomCode}` ;               
                           
                
                           
        
    } while (await User.exists({referralCode}));
    
    return referralCode ;
    
    
    
}



const findReferringUser = async (referralCode) => {
    
    if(typeof referralCode !== "string" || !referralCode.trim()) {
        
        throw new ValidationError({referralCode : "Invalid referral code"})
        
    }
    
    const code = referralCode.trim().toUpperCase();
    
    const referringUser = await User.findOne({
        
        referralCode : code ,
        isVerified : true,
        isBlocked : false,
        referralCount : {$lt : 5}
        
        
    });
    
    if(!referringUser) {
        throw new ValidationError({referralCode : "Invalid or unavailable referralCode"});
        
    }
    
    
    return referringUser;
    
    
    
    
    
}



const processReferralRewardService = async(referredUser , session) => {
    
    if(!session || !session.inTransaction()) {
        
        throw new Error("An active MongoDB transaction is required");
    }
    
    if(!referredUser || !referredUser._id) {
        
        throw new Error("Invalid referred User.");
    }
    
    // no referral code was used during signup
    if(!referredUser.referredBy) {
        return null;
        
    }
    
    
    
    const referrerId = referredUser.referredBy;
    
    
    // prevent the self referral
    
    if(String(referrerId) === String(referredUser._id)) {
        throw new ValidationError({referralCode :"SELF_REFERRAL_NOT_ALLOWED"});  
    }
    
    
    
    
    const referrer = await User.findOneAndUpdate(
        {
            _id : referrerId,
            isVerified : true,
            isBlocked : false,
            $or : [
                {referralCount : {$lt : 5}},
                {referralCount: {$exists : false}}
                
            ]   
        },
        
        { $inc : {referralCount : 1}} ,
        
        
        { new : true  , session , runValidators : true}

    );
    
    
    if(!referrer) {
        return null;
        
    }
    
    // ref record
    const [referral] = await Referral.create([
        {
            referrerId: referrer._id,
            referredUserId :referredUser._id,
            referralCode : referrer.referralCode,
            referrerRewardPaise : 10000,
            referredUserRewardPaise : 10000
            
            
        }] ,
    
        {session}
        
        
    );
    
    // Credit ₹100 to the referrer's wallet.
   const referrerTransaction = await creditWalletService(
        {
            userId: String(referrer._id),
            amountPaise: 10000,
            source: "REFERRAL_REWARD",
            referenceId: referral._id,
            idempotencyKey: `REFERRAL:${referral._id}:REFERRER`,
            description: "Referral reward"
        },
        session
    );
    
    

    // Credit ₹100 to the referred user's wallet.
    
   const referredUserTransaction = await creditWalletService(
        {
            userId: String(referredUser._id),
            amountPaise: 10000,
            source: "REFERRAL_REWARD",
            referenceId: referral._id,
            idempotencyKey: `REFERRAL:${referral._id}:REFERRED_USER`,
            description: "Signup referral reward"
        },
        session
    );

  
    
    const updatedReferral = await Referral.findByIdAndUpdate(referral._id ,
        {
            $set :{referrerTransactionId : referrerTransaction._id ,
                referredUserTransactionId : referredUserTransaction._id
            }
        } ,
        
        
        { new : true , runValidators : true  , session}
        
        
    );
    
    
    return updatedReferral;
    
    
 
}


module.exports = { generateReferralCode, findReferringUser, processReferralRewardService};