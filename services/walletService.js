const mongoose = require("mongoose");

const Wallet = require("../models/walletModel");
const WalletTransaction = require("../models/walletTransactionModel");
const ValidationError = require("../utils/validationError");
const walletTopUpModel = require("../models/walletTopUpModel");


const getOrCreateWalletService = async(userId, existingSession = null) => {
    
    
  
     if (
        typeof userId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(userId) ||
        !mongoose.Types.ObjectId.isValid(userId)
    ) {
        throw new ValidationError({
            user: "Invalid user information."
        });
    }
    
    try {
        
        
        const options = { new : true , upsert : true , runValidators : true , setDefaultsOnInsert : true};
        
        if(existingSession) {
            
            options.session = existingSession;
            
        }
        
        
         const wallet = await Wallet.findOneAndUpdate({userId} ,
            
            
            {$setOnInsert : {userId , balancePaise : 0}},
            
            
         options
            
        ).lean();
        
        return wallet;
         
    } catch(error) {
        
        if(error.code === 11000) {
            
            
            if(existingSession) {
                throw error;
            }
            
            const existingWallet = await Wallet.findOne({userId}).lean();
            
            if(existingWallet) {
                return existingWallet;
            }
            
            
        }
        
        throw error;
        
    }
    
    
    
};


const creditWalletService = async({userId , amountPaise , source ,  referenceId = null, idempotencyKey , description} , existingSession = null) => {
    




    if (
        typeof userId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(userId) ||
        !mongoose.Types.ObjectId.isValid(userId)
    ) {
        throw new ValidationError({
            user: "Invalid user information."
        });
    }
    
    
    
      if (
        !Number.isSafeInteger(amountPaise) ||
        amountPaise <= 0
    ) {
        throw new ValidationError({
            amount: "Invalid wallet credit amount."
        });
    }

    
    const allowedSources = ["TOPUP", "CANCELLATION_REFUND","RETURN_REFUND","REFERRAL_REWARD"];
    
      if (!allowedSources.includes(source)) {
        throw new ValidationError({
            source: "Invalid wallet credit source."
        });
    }
    
    
    
      if (
        referenceId !== null &&
        !mongoose.Types.ObjectId.isValid(referenceId)
    ) {
        throw new ValidationError({
            reference: "Invalid transaction reference."
        });
    }
    
    
    
    
        if (
        typeof idempotencyKey !== "string" ||
        !idempotencyKey.trim() ||
        idempotencyKey.trim().length > 150
    ) {
        throw new ValidationError({
            transaction: "Invalid transaction reference."
        });
    }
    
    
    idempotencyKey = idempotencyKey.trim();
    
     if (
        typeof description !== "string" ||
        !description.trim() ||
        description.trim().length > 200
    ) {
        throw new ValidationError({
            description: "Invalid transaction description."
        });
    }
    
    
    
    const isOwnSession = !existingSession;
    
    
if(existingSession  && !existingSession.inTransaction()) {
    throw new Error("An active mongoDB transaction is required")
}
    
    const session = existingSession || await mongoose.startSession();
    
    let createdTransaction = null;
    
    
    try {
        
        //wallet operations
        
        const performCredit = async(session) => {
            
            
            
            // with same session
            
            
            const wallet = await getOrCreateWalletService(userId , session);
            
            const existingTransaction = await WalletTransaction.findOne({idempotencyKey}).session(session).lean();
            
    
        
        
        if(existingTransaction) {
            
         const isSameOperation =
    String(existingTransaction.userId) === userId &&
    String(existingTransaction.walletId) === String(wallet._id) &&
    existingTransaction.type === "CREDIT" &&
    existingTransaction.amountPaise === amountPaise &&
    existingTransaction.source === source &&
    String(existingTransaction.referenceId || "") ===
    String(referenceId || "") &&
    existingTransaction.description === description.trim();
    
            
                    if(!isSameOperation) {
                         throw new ValidationError({ transaction : "Transaction refernce already used"});
                    }
                    
                    createdTransaction = existingTransaction;
                    
                    return ;
                    
            
            
        }
        
        
        
        
        const updatedWallet = await Wallet.findOneAndUpdate({
            _id: wallet._id , balancePaise : { $lte : Number.MAX_SAFE_INTEGER - amountPaise}
        },
        
        { $inc  :    {balancePaise : amountPaise} },
        
        { new : true , runValidators: true , session}
        
    );
    
    
    if(!updatedWallet) {
        throw new ValidationError({wallet : "Unable to update wallet balance"});
    }
    
     
    
    
    // wallet transaction record
    
    
    
    const [transaction] = await WalletTransaction.create([
        {
            walletId : updatedWallet._id,
            userId,
            type :"CREDIT",
            source ,
            amountPaise,
            balanceAfterPaise : updatedWallet.balancePaise,
            referenceId,
            idempotencyKey,
            description : description.trim()
       
            
        }
        
    ],  {session}

);

createdTransaction = transaction;

        };
    
        
        
        
        if(isOwnSession) {
            
            await session.withTransaction(async() => {
                await performCredit(session);
            })
        
        
        
      } else {
        
        
        // callers trans
        await performCredit(session);
        
      }
      
      
      return createdTransaction;
        
    } catch(error) {
        
        if(!isOwnSession) {
            throw error;
        }
        
        
        
        const isDuplicateIdempotencyKey = error.code === 11000 && ( error.keyPattern?.idempotencyKey || error.keyValue?.idempotencyKey);
        
        if(isDuplicateIdempotencyKey) {
            
            // find trans already used with this key
            
            const existingTransaction = await WalletTransaction.findOne({idempotencyKey}).lean();
            
            if(existingTransaction) {
                
                const wallet = await Wallet.findOne({userId}).lean();
                
                
                
                
                  const isSameOperation =
                wallet &&
                String(existingTransaction.walletId) === String(wallet._id) &&
                String(existingTransaction.userId) === userId &&
                existingTransaction.type === "CREDIT" &&
                existingTransaction.amountPaise === amountPaise &&
                existingTransaction.source === source &&
                String(existingTransaction.referenceId || "") ===
                    String(referenceId || "") &&
                existingTransaction.description === description.trim();
                
                
                
                if(isSameOperation) {
                    return existingTransaction;
                
                }
                
            }
            
        }
        
        throw error;
        
        
        
        
     
          
        }finally {
            
         if(isOwnSession) {
            await session.endSession();
         }
            
        
    }
    
    

    
}




const debitWalletService = async({ userId, amountPaise, source , referenceId = null , idempotencyKey , description}, existingSession = null) => {
    
    
     if (
        typeof userId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(userId) ||
        !mongoose.Types.ObjectId.isValid(userId)
    ) {
        throw new ValidationError({
            user: "Invalid user information."
        });
    }
    
    
    
       if (
        !Number.isSafeInteger(amountPaise) ||
        amountPaise <= 0
    ) {
        throw new ValidationError({
            amount: "Invalid wallet debit amount."
        });
    }
    
    
    const allowedSources = ["ORDER_PAYMENT"];
    
    if(!allowedSources.includes(source)) {
        throw new ValidationError({source : "Invalid wallet debit source"});
    }
    
    
    
      if (
        referenceId !== null &&
        !mongoose.Types.ObjectId.isValid(referenceId)
    ) {
        throw new ValidationError({
            reference: "Invalid transaction reference."
        });
    }
    
    
    
    
       if (
        typeof idempotencyKey !== "string" ||
        !idempotencyKey.trim() ||
        idempotencyKey.trim().length > 150
    ) {
        throw new ValidationError({
            transaction: "Invalid transaction reference."
        });
    }
    
    
    
        idempotencyKey = idempotencyKey.trim();
        
        
         if (
        typeof description !== "string" ||
        !description.trim() ||
        description.trim().length > 200
    ) {
        throw new ValidationError({
            description: "Invalid transaction description."
        });
    }

    description = description.trim();
        
    
    
    
    // identfy the ownership 
    
    
    const isOwnSession = !existingSession;
    
    if(existingSession && !existingSession.inTransaction()) {
        throw new Error("An active MongoDB transaction is required");
        
    }
    
    
    const session = existingSession || await mongoose.startSession();
    
    
     let createdTransaction = null;
     
     
     
     try {
        
        
        const performDebit = async(session) => {
            
            const wallet = await getOrCreateWalletService(userId,session);
            
            
            const existingTransaction = await WalletTransaction.findOne({idempotencyKey}).session(session).lean();
            
            
            if(existingTransaction) {
                
                const isSameOperation = 
                
                
                
                  String(existingTransaction.userId) === userId &&
                    String(existingTransaction.walletId) === String(wallet._id) &&
                    existingTransaction.type === "DEBIT" &&
                    existingTransaction.amountPaise === amountPaise &&
                    existingTransaction.source === source &&
                    String(existingTransaction.referenceId || "") ===
                    String(referenceId || "") &&
                    existingTransaction.description === description;
                    
                    if(!isSameOperation) {
                        throw new ValidationError({transaction : "Transaction refernce already used"});
                    }
                    
                    
                    createdTransaction = existingTransaction ;
                    return ;
                  
            
            }

            // deduct the balance atomically
            
            
            
            const updatedWallet = await Wallet.findOneAndUpdate(
                {
                    _id : wallet._id ,
                    balancePaise : { $gte : amountPaise}
        
                }, 
            
                { $inc : { balancePaise : -amountPaise}} ,
                
            { new : true , runValidators : true , session}
            
            
            );
            
            
            if(!updatedWallet) {
                throw new ValidationError({wallet : "Insufficient wallet balance."})
            }
            
            
            
            // create transaction record
            
            
            const [transaction] = await WalletTransaction.create([
                {
                    walletId : updatedWallet._id,
                    userId,
                    type : "DEBIT" ,
                    source, 
                    amountPaise,
                    balanceAfterPaise : updatedWallet.balancePaise,
                    referenceId,
                    idempotencyKey,
                    description
                    
                    
                    
                }],
            
                {session}
            
            
            );
            
            
            
            createdTransaction = transaction;
      
        };
        
        
        
        // Decide who manages the transaction
        if(isOwnSession) {
            
            await session.withTransaction(async() => {
                await performDebit(session)
            })
        } else {
            
            //else use callers trans
            
            await performDebit(session);
        }
        
        
        return createdTransaction;
      
        
     } catch (error) {
        
        if(!isOwnSession) {
            throw error;
        }
        
        const isDuplicateIdempotencyKey = error.code === 11000 && (error.keyPattern?.idempotencyKey || error.keyValue?.idempotencyKey);
        
        
        if(isDuplicateIdempotencyKey) {
            
            const existingTransaction = await WalletTransaction.findOne({idempotencyKey}).lean();
            
            if(existingTransaction) {
                const wallet = await Wallet.findOne({userId}).lean();
        
            
            
             const isSameOperation =
                    wallet &&
                    String(existingTransaction.walletId) === String(wallet._id) &&
                    String(existingTransaction.userId) === userId &&
                    existingTransaction.type === "DEBIT" &&
                    existingTransaction.amountPaise === amountPaise &&
                    existingTransaction.source === source &&
                    String(existingTransaction.referenceId || "") ===
                    String(referenceId || "") &&
                    existingTransaction.description === description;
                    
                    
                    if(isSameOperation) {
                        
                        return existingTransaction;
                    }
            
            
        } 
        
    }
        
         throw error;
         
        
     }  finally {
        
        if (isOwnSession) {
            await session.endSession();
        }
        
     } 
     
 
    
};




const getWalletTransactionsService =  async (userId , query= {}) => {
    
    
    
      if (
        typeof userId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(userId) ||
        !mongoose.Types.ObjectId.isValid(userId)
    ) {
        throw new ValidationError({
            user: "Invalid user ID."
        });
    }
    
    
    
    
    
      if (
        !query ||
        typeof query !== "object" ||
        Array.isArray(query)
    ) {
        throw new ValidationError({
            query: "Invalid search parameters."
        });
    }
    
    
    
    const allowedFields = ["page", "limit", "search" , "type", "source" ,"startDate" , "endDate"];
    
    const invalidField = Object.keys(query).find((field) => !allowedFields.includes(field));
    
    
    if(invalidField) {
        throw new ValidationError({query : `Invalid search parameter : ${invalidField}`});
    }
    
    const pageValue = query.page || "1";
    const limitValue = query.limit || "10" ;
    
    
    
    if (
        typeof pageValue !== "string" ||
        !/^[1-9]\d*$/.test(pageValue)
    ) {
        throw new ValidationError({
            page: "Invalid page number."
        });
    }
    
    
    
    
        if (
        typeof limitValue !== "string" ||
        !/^[1-9]\d*$/.test(limitValue)
    ) {
        throw new ValidationError({
            limit: "Invalid limit."
        });
 

     }
     
     
       const page = Number(pageValue);
    const limit = Number(limitValue) ;
    
    
    if (
        !Number.isSafeInteger(page) ||
        !Number.isSafeInteger(limit) ||
        limit > 50
    ) {
        throw new ValidationError({
            pagination: "Invalid pagination values."
        });
    }
    
    
    const skip = (page-1)  * limit ;
    
       if (!Number.isSafeInteger(skip)) {
        throw new ValidationError({
            page: "Invalid page number."
        });
    }

        
    
    // validate search
    
    
    
    let search = "";
    
    
    if(query.search !== undefined) {
        
        if(typeof query.search !== "string" || query.search.length > 100) {
            throw new ValidationError({search : "Invalid search value"});
        }
        
        search = query.search.trim();
       
        
    }
    
    
    
    const allowedTypes = ["CREDIT" ,"DEBIT"];
    
    
    if(query.type !== undefined && !allowedTypes.includes(query.type)) {
        
        throw new ValidationError({type : "Invalid transaction type"});
        
    } 
    
    const allowedSources = ["TOPUP" ,"ORDER_PAYMENT", "CANCELLATION_REFUND", "RETURN_REFUND","REFERRAL_REWARD"];
    
    
    if(query.source !== undefined && !allowedSources.includes(query.source)) {
        
        throw new ValidationError ({source : "Invalid transaction source."});
        
        
    }
    
    
    
    const validateDate = (date , fieldName) => {
        
        if(date === undefined) {
            
            return null;
            
        }
        
        
         if (
            typeof date !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(date)
        ) {
            throw new ValidationError({
                [fieldName]: "Enter a valid date in YYYY-MM-DD format."
            });
        }
        
        
        const parsedDate = new Date(`${date}T00:00:00.000Z`);
        
        
        if(Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0,10) !== date) {
            
            throw new ValidationError({[fieldName] : "Invalid date"})
        }
        
        return parsedDate;
     
    };
    
    const startDate = validateDate (query.startDate ,"startDate");
    
    const endDate = validateDate(query.endDate ,"endDate");
    
       if (startDate && endDate && startDate > endDate) {
        throw new ValidationError({
            date: "Start date cannot be after end date."
        });
    }

    
    
    
    
    // build the filter
    
    
    const filter =  { userId : new mongoose.Types.ObjectId(userId)};
    
    if(query.type) {
        filter.type = query.type;
    }
    
    
    if (query.source) {
        filter.source = query.source;
    }
    
    
    if(search) {
        const escapedSearch = search.replace( /[.*+?^${}()|[\]\\]/g,
            "\\$&");
            
            
            filter.description = {$regex : escapedSearch , $options : "i"}
            
        
    }
    
    
    if(startDate || endDate) {
        filter.createdAt = {};
        
        
        if(startDate) {
            filter.createdAt.$gte = startDate;
            
            
        }
        
        
        if(endDate) {
            
            const nextDay = new Date(endDate);
            
            nextDay.setUTCDate(nextDay.getUTCDate() +1);
            
            filter.createdAt.$lt = nextDay;
            
        }
       
    }
    
    // total count
    
    const totalTransactions = await WalletTransaction.countDocuments(filter);
    
    const totalPages = Math.ceil(totalTransactions / limit);
    
    
    // get trans from db
    
    
    const transactions = await WalletTransaction.find(filter)
    .sort({createdAt : -1, _id: -1})
    .skip(skip)
    .limit(limit)
    .lean();
        
    
    
    return {
        
        transactions ,
        
        pagination : {currentPage : page , limit , totalTransactions , totalPages , hasNextPage : page < totalPages,
            hasPreviousPage : page > 1
        }
        
    };
    
    
    
        
     
     
     
     
     
     
    }






    
    
    



module.exports = {getOrCreateWalletService , creditWalletService, debitWalletService , getWalletTransactionsService};