const mongoose = require("mongoose");

const Order = require("../models/orderModel");
const User = require("../models/userModel");
const ReturnRequest = require("../models/returnRequestModel");

const ValidationError = require("../utils/validationError");



const getAdminReturnRequestsService = async(query = {}) => {
    
    const allowedFields = ["page", "limit", "search" , "status"];
    
    if (!query || typeof query !== "object" || Array.isArray(query)) {
        throw new ValidationError({
            query: "Invalid return request search."
        });
    }
    
    const unexpectedFields = Object.keys(query).filter(
    field => !allowedFields.includes(field)
);


if (unexpectedFields.length > 0) {
        throw new ValidationError({
            query: "Invalid search parameters found."
        });
    }
    
    
    
    for (const field of Object.keys(query)) {
    if (typeof query[field] !== "string") {
        throw new ValidationError({
            [field]: `Invalid ${field} value.`
        });
    }
}



  const {
        page = "1",
        limit = "10",
        search = "",
        status = "All"
    } = query;


  // Validate pagination
    if (!/^[1-9]\d*$/.test(page) || !/^[1-9]\d*$/.test(limit)) {
        throw new ValidationError({
            pagination: "Page and limit must be positive whole numbers."
        });
    }
    
    
    
    const currentPage = Number(page);
    const pageSize = Number(limit);
    
    
    
    
      if (!Number.isSafeInteger(currentPage)) {
        throw new ValidationError({
            page: "Invalid page number."
        });
    }

    if (!Number.isSafeInteger(pageSize) || pageSize > 50) {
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

    if (
        trimmedSearch.length > 100 ||
        /[\u0000-\u001F\u007F]/.test(trimmedSearch)
    ) {
        throw new ValidationError({
            search: "Search must be 100 characters or fewer."
        });
    }
    
    
    
    
    // Validate return status
    const allowedStatuses = ["Requested", "Approved", "Rejected"];

    if (status !== "All" && !allowedStatuses.includes(status)) {
        throw new ValidationError({
            status: "Invalid return request status."
        });
    }
    
    
    
    const filter = {};

    if (status !== "All") {
        filter.status = status;
    }

    
       // Search by order ID or customer information
    if (trimmedSearch) {

        const escapedSearch = trimmedSearch.replace(
            /[.*+?^${}()|[\]\\]/g,
            "\\$&"
        );

        const searchRegex = new RegExp(escapedSearch, "i");

        const [matchingUsers, matchingOrders] = await Promise.all([

            User.find({
                $or: [
                    { name: searchRegex },
                    { email: searchRegex },
                    { phone: searchRegex }
                ]
            }).select("_id").lean(),

            Order.find({
                orderId: searchRegex
            }).select("_id").lean()

        ]);

        const matchingUserIds = matchingUsers.map(user => user._id);
        const matchingOrderIds = matchingOrders.map(order => order._id);

        filter.$or = [
            { userId: { $in: matchingUserIds } },
            { orderId: { $in: matchingOrderIds } }
        ];

    }


    const [returnRequests, totalRequests] = await Promise.all([

        ReturnRequest.find(filter)
            .populate({
                path: "orderId",
                select: "orderId createdAt orderStatus finalAmount paymentStatus"
            })
            .populate({
                path: "userId",
                select: "name email phone"
            })
            .sort({ requestedAt: -1, _id: -1 })
            .skip(skip)
            .limit(pageSize)
            .lean(),

        ReturnRequest.countDocuments(filter)

    ]);


    const totalPages = Math.ceil(totalRequests / pageSize);

    return {
        returnRequests,
        totalRequests,
        currentPage,
        pageSize,
        totalPages,
        hasNextPage: currentPage < totalPages,
        hasPreviousPage: currentPage > 1
    };

};

    
    // Approve or reject a return request
const reviewReturnRequestService = async (
    orderId,
    decision,
    rejectionReason = null
) => {

    // Validate order ID
    if (typeof orderId !== "string" || !/^NB[A-F0-9]{16}$/.test(orderId)) {
        throw new ValidationError({
            order: "Invalid order ID."
        });
    }


    // Validate admin decision
    if (!["Approved", "Rejected"].includes(decision)) {
        throw new ValidationError({
            status: "Invalid return request decision."
        });
    }

    
    let trimmedRejectionReason = null;
    
    
    
     // Rejection reason is mandatory when rejecting
    if (decision === "Rejected") {

        if (typeof rejectionReason !== "string") {
            throw new ValidationError({
                rejectionReason: "Rejection reason is required."
            });
        }

        
         trimmedRejectionReason = rejectionReason.trim();
         
         if (
            trimmedRejectionReason.length < 10 ||
            trimmedRejectionReason.length > 500
        ) {
            throw new ValidationError({
                rejectionReason: "Rejection reason must be between 10 and 500 characters."
            });
        }

}


const session = await mongoose.startSession();

let updatedRequest;


try {
    
    
    await session.withTransaction(async () => {
        
         const order = await Order.findOne({ orderId })
                .select("_id returnStatus")
                .session(session)
                .lean();

            if (!order) {
                throw new ValidationError({
                    order: "Order not found."
                });
            }
            
            
             // Find the return request belonging to this order
            const returnRequest = await ReturnRequest.findOne({
                orderId: order._id
            })
                .select("_id status")
                .session(session)
                .lean();

            if (!returnRequest) {
                throw new ValidationError({
                    returnRequest: "Return request not found."
                });
            }

            
          // Only pending requests can be reviewed
            if (returnRequest.status !== "Requested") {
                throw new ValidationError({
                    status: "This return request has already been reviewed."
                });
            }
            
           
            
            const reviewedAt = new Date();
            
            
                        // Update the return request
           
 updatedRequest = await ReturnRequest.findOneAndUpdate(
                {
                    _id: returnRequest._id,
                    status: "Requested"
                },
                {
                    $set: {
                        status: decision,
                        rejectionReason: trimmedRejectionReason,
                        reviewedAt
                    }
                },
                {
                    new: true,
                    runValidators: true,
                    session
                }
            ).lean();
            
            
              if (!updatedRequest) {
                throw new ValidationError({
                    status: "Return request was changed by another admin. Please refresh and try again."
                });
            }
            
            
            
           
            // Update the order's return status
            const updatedOrder = await Order.findOneAndUpdate(
                {
                    _id: order._id
                },
                {
                    $set: {
                        returnStatus: decision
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
                    order: "Unable to update order return status."
                });
            }   
        
    });
    
    
    return updatedRequest;
    
    
    
    
} finally {
    
    
    await session.endSession();
}
};


module.exports = {
    getAdminReturnRequestsService,
    reviewReturnRequestService
};

