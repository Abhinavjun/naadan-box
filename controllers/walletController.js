
const { getOrCreateWalletService, getWalletTransactionsService} = require("../services/walletService");

const { getUserProfileService } = require("../services/profileService");

const { getMyOrdersService } = require("../services/orderService");

const loadWallet = async(req,res,next) => {
    
    try {
        
        const userId = req.session.userId;
        const user= await getUserProfileService(userId)
        
        const page ="1";
        const limit = 10;
        
        const ordersData = await getMyOrdersService(userId, page , limit);
        
        const wallet = await getOrCreateWalletService(userId);
        
     return res.status(200).render("user/profile", {
            user,
            activeTab: "wallet",
            ...ordersData,
            wallet,
            transactions: [],
            pagination: null,
            query: {}
        });

        
    } catch(error) {
        return next(error);
        
        
    }
    
};


const loadWalletTransactions = async(req,res,next) => {
    
    try {
        const userId = req.session.userId;
        
        
        const user = await getUserProfileService(userId);
        
        const page = req.query.page || "1";
        
        const limit = 10;
        
        const ordersData = await getMyOrdersService(userId , "1", limit);
        
        
        const result = await getWalletTransactionsService(userId , req.query);
        
        const wallet = await getOrCreateWalletService(userId);
        
        return res.status(200).render("user/profile", {
            user,
            activeTab: "wallet",
            ...ordersData,
            wallet,
            transactions: result.transactions,
            pagination: result.pagination,
            query: req.query
        });
        
      
        
    } catch (error) {
        return next(error);
    }
    
};











module.exports = {
   loadWallet ,loadWalletTransactions
};
