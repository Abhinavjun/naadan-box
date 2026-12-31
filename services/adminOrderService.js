const mongoose = require("mongoose");
const Order = require("../models/orderModel");
const User = require("../models/userModel");
const ValidationError = require("../utils/validationError");
const OrderItem = require("../models/orderItemModel");
const { cancelOrderItemsService } = require("./orderService");
const Invoice = require("../models/invoiceModel");




const getAdminOrdersService = async(query = {}) => {
  
    const allowedFields = ["page" ,"limit","search","status", "sortBy", "sortOrder"];
    
    if(!query  || typeof query !== "object" || Array.isArray(query)) {
        
        throw new ValidationError({query : "Invalid order search request"});
        
    }
    
    const unexpectedFields = Object.keys(query).filter((field) => !allowedFields.includes(field));
    
    if(unexpectedFields.length > 0) {
        throw new ValidationError({query: "Invalid search parameters found."});
        
    }
    
    for(const field of Object.keys(query)) {
        if(typeof query[field] !== "string") {
            throw new ValidationError({[field] : `Invalid ${field} value.`});
        }
    }
    
    const { page = "1",limit = "10", search = "", status = "All", sortBy = "createdAt", sortOrder = "desc"} = query;
    
    if (!/^[1-9]\d*$/.test(page) || !/^[1-9]\d*$/.test(limit)) {
        throw new ValidationError({
            pagination: "Page and limit must be positive whole numbers."
        });
    }
    
    const currentPage = Number(page);
    const pageSize = Number(limit);
    
    if (!Number.isSafeInteger(currentPage) || currentPage < 1) {
        throw new ValidationError({
            page: "Invalid page number."
        });
    }
    
    if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 50) {
        throw new ValidationError({
            limit: "Limit must be between 1 and 50."
        });
    }

    const skip = (currentPage - 1) * pageSize; 
    
    if (!Number.isSafeInteger(skip)) {
        throw new ValidationError({
            page: "Invalid page number."
        });
    }
    
    const trimmedSearch = search.trim();
    
    if(trimmedSearch.length > 100 || /[\u0000-\u001F\u007F]/.test(trimmedSearch)) {
        throw new ValidationError({search : "Search must be 100 characters or fewer."});
    }
    
    const allowedStatuses = ["Placed","Processing", "Shipped", "Out for Delivery", "Delivered" , "Cancelled"];
    
    if (status !== "All" && !allowedStatuses.includes(status)) {
        throw new ValidationError({
            status: "Invalid order status selected."
        });
    }
    
    const allowedSortFields = ["createdAt" , "finalAmount", "orderId", "orderStatus"];
    
    if (!allowedSortFields.includes(sortBy)) {
        throw new ValidationError({
            sortBy: "Invalid sorting field."
        });
    }
    
    if (!["asc", "desc"].includes(sortOrder)) {
        throw new ValidationError({
            sortOrder: "Invalid sorting direction."
        });
    }
    
    const filter = {};
    
    if(status !== "All") {
        filter.orderStatus = status;
    }
    
    if(trimmedSearch) {
        
        const escapedSearch = trimmedSearch.replace(
            /[.*+?^${}()|[\]\\]/g,
            "\\$&"
        );
        
        const searchRegex = new RegExp(escapedSearch, "i");
        
        const matchingUsers = await User.find({$or:[
            
            {name : searchRegex},
            {email : searchRegex},
            {phone : searchRegex}
            
        ]}).select("_id").lean();
        
        const matchingUserIds = matchingUsers.map((user) => user._id);
        
        filter.$or = [
            {orderId : searchRegex},
            {"address.fullName" : searchRegex},
            {"address.phone" : searchRegex},
            {userId : {$in : matchingUserIds}}
        ];
        
    }
    
    const sortDirection = sortOrder === "asc" ? 1 : -1;
    
    const sortOptions = {[sortBy] : sortDirection, _id : sortDirection};
    
    const [orders , totalOrders] = await Promise.all([
        
        Order.find(filter)
            .select("orderId userId createdAt orderStatus paymentStatus paymentMethod finalAmount address")
            .populate({path: "userId", select : "name email phone"})
            .sort(sortOptions)
            .skip(skip)
            .limit(pageSize)
            .lean(),
        
        Order.countDocuments(filter)
        
    ]);
    
    const totalPages = Math.ceil(totalOrders / pageSize);
    
    return {
        orders,
        totalOrders,
        currentPage,
        pageSize,
        totalPages,
        hasNextPage : currentPage < totalPages,
        hasPreviousPage : currentPage > 1
    };
    
};





const getAdminOrderDetailsService = async(orderId) => {
    
    if(typeof orderId !== "string" ||  !/^NB[A-F0-9]{16}$/.test(orderId) ) {
        
        throw new ValidationError ({order : "Invalid order ID."});
        
    }
    
    const order = await Order.findOne({orderId})
         
    .select("orderId userId createdAt orderStatus statusHistory subtotal productDiscount couponDiscount totalDiscount shippingCharge finalAmount paymentMethod paymentStatus address expectedDelivery returnStatus")
    .populate({path : "userId", select: "name email phone"}).lean();
    
    if(!order) {
        throw new ValidationError({ order : "Order not found."});
    }
    
    
const orderItems = await OrderItem.find({orderId: order._id})
    .select("productName variantName price quantity itemTotal itemStatus cancellationReason returnStatus returnReason")
    .sort({createdAt:1 , _id:1})
    .lean();
    
    
    if(!orderItems || orderItems.length === 0) {
        throw new ValidationError({order : "Order items not found."});
    }
    
    
    return { order , orderItems};
    
    
};



const updateOrderStatusService = async(orderId, newStatus) => {
    
    if(typeof orderId !== "string" ||!/^NB[A-F0-9]{16}$/.test(orderId) ) {
    
        throw new ValidationError({order : "Invalid order ID"});
        
    }
    
const allowedStatuses = [ 
    "Placed" ,"Processing", "Shipped" ,"Out for Delivery", "Delivered"
];


if( typeof newStatus !== "string" || !allowedStatuses.includes(newStatus)) {
    
    throw new ValidationError({ status :"Invalid order status"});
    
}

const allowedTransitions = { 
    
    "Placed" : ["Processing"],
    "Processing" : ["Shipped"],
    "Shipped" : ["Out for Delivery"] ,
    "Out for Delivery" : ["Delivered"],
    "Delivered" : []

}


const session = await mongoose.startSession();

let updatedOrder ;

try {
    
await session.withTransaction (async () => {
    
    const order = await Order.findOne({orderId})
    .select("_id orderStatus")
    .session(session)
    .lean()
    
    if(!order) {
        throw new ValidationError({order : "Order not found."})
    }

    
    if(!allowedTransitions[order.orderStatus] ?. includes(newStatus)) {
        
        throw new ValidationError ({status : `Cannot change order status from ${order.orderStatus}`});
        
    }
    
    updatedOrder = await Order.findOneAndUpdate(
    {
        _id: order._id,
        orderStatus: order.orderStatus
    },
    {
        $set: {
            orderStatus: newStatus
        },
        $push: {
            statusHistory: {
                status: newStatus,
                updatedAt: new Date()
            }
        }
    },
    {
        new: true,
        runValidators: true,
        session
    }
).lean();


    
    if(!updatedOrder ) {
        throw new ValidationError({status : "Order status was changed by another request. Please refresh and try again."});
        
    }
    
    // update individual order items
    
await OrderItem.updateMany(
    {orderId : order._id , itemStatus: {$ne: "Cancelled"}},
    {$set: {itemStatus : newStatus}},
    {
        session,
        runValidators: true
    }
);
    
    
});


return updatedOrder;

} finally {
    
    await session.endSession();
}


    
}


const confirmCodPaymentService = async (orderId) => {

    if (
        typeof orderId !== "string" ||
        !/^NB[A-F0-9]{16}$/.test(orderId)
    ) {
        throw new ValidationError({ order: "Invalid order ID" });
    }

    const session = await mongoose.startSession();

    try {

        let updatedOrder;

        await session.withTransaction(async () => {

            const order = await Order.findOne({ orderId })
                .select("_id orderStatus paymentMethod paymentStatus")
                .session(session)
                .lean();

            if (!order) {
                throw new ValidationError({ order: "Order not found" });
            }

            if (order.orderStatus !== "Delivered") {
                throw new ValidationError({
                    status: "Payment can only be confirmed after the order is delivered"
                });
            }

            if (order.paymentMethod !== "COD") {
                throw new ValidationError({
                    paymentMethod: "Payment confirmation is only available for COD orders."
                });
            }

            if (order.paymentStatus !== "Pending") {
                throw new ValidationError({
                    paymentStatus: "Payment is already processed."
                });
            }

            const paymentCompletedAt = new Date();

            updatedOrder = await Order.findOneAndUpdate(
                {
                    _id: order._id,
                    orderStatus: "Delivered",
                    paymentMethod: "COD",
                    paymentStatus: "Pending"
                },
                {
                    $set: {
                        paymentStatus: "Paid",
                        paymentCompletedAt
                    }
                },
                {
                    new: true,
                    runValidators: true,
                    session
                }
            ).lean();

            if (!updatedOrder) {
                throw new ValidationError({
                    paymentStatus: "Payment status was changed by another request. Please refresh and try again."
                });
            }

            const updatedInvoice = await Invoice.findOneAndUpdate(
                {
                    orderId: order._id,
                    "payment.method": "COD",
                    "payment.status": "Pending"
                },
                {
                    $set: {
                        "payment.status": "Paid",
                        "payment.paymentCompletedAt": paymentCompletedAt
                    }
                },
                {
                    new: true,
                    runValidators: true,
                    session
                }
            );

            if (!updatedInvoice) {
                throw new ValidationError({
                    invoice: "Invoice not found or invoice payment status could not be updated."
                });
            }

        });

        return updatedOrder;

    } finally {
        await session.endSession();
    }
};


const cancelAdminOrderService = async(orderId, itemId = null, cancellationReason = null ) => {
    
    return await cancelOrderItemsService (orderId, null, itemId, cancellationReason , true);
    
};

    




module.exports = {getAdminOrdersService , getAdminOrderDetailsService , updateOrderStatusService, confirmCodPaymentService, cancelAdminOrderService};


