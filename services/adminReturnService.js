const mongoose = require("mongoose");

const Order = require("../models/orderModel");
const User = require("../models/userModel");
const ReturnRequest = require("../models/returnRequestModel");

const ValidationError = require("../utils/validationError");


const crypto = require("crypto");
const OrderItem = require("../models/orderItemModel");
const { creditWalletService } = require("./walletService");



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
    const allowedStatuses = ["Requested", "Approved", "Rejected","Refunded"];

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
    returnRequestId,
    decision,
    rejectionReason = null
) => {

    
if (
    typeof returnRequestId !== "string" ||
    !mongoose.Types.ObjectId.isValid(returnRequestId)
) {
    throw new ValidationError({
        returnRequest: "Invalid return request ID."
    });
}

    // Validate admin decision.
    if (!["Approved", "Rejected"].includes(decision)) {
        throw new ValidationError({
            status: "Invalid return request decision."
        });
    }

    let trimmedRejectionReason = null;

    // Rejection reason is mandatory when rejecting.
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

        
if (
    typeof returnRequestId !== "string" ||
    !mongoose.Types.ObjectId.isValid(returnRequestId)
) {
    throw new ValidationError({
        returnRequest: "Invalid return request ID."
    });
}



const returnRequest = await ReturnRequest.findById(returnRequestId)
    .session(session)
    .lean();

if (!returnRequest) {
    throw new ValidationError({
        returnRequest: "Return request not found."
    });
}

// Find the order belonging to this return request.
const order = await Order.findOne({
    _id: returnRequest.orderId,
    userId: returnRequest.userId
})
    .select("_id orderId userId paymentMethod paymentStatus returnStatus")
    .session(session)
    .lean();

if (!order) {
    throw new ValidationError({
        order: "Order not found."
    });
}
            
            
            

            
            if (returnRequest.userId.toString() !== order.userId.toString()) {
                 throw new ValidationError({  returnRequest: "Return request does not belong to this order's customer."});
}

            // Only pending requests can be reviewed.
            if (returnRequest.status !== "Requested") {
                throw new ValidationError({
                    status: "This return request has already been reviewed."
                });
            }

            const reviewedAt = new Date();
            
            
            if (
    !Array.isArray(returnRequest.items) ||
    returnRequest.items.length === 0
) {
    throw new ValidationError({
        returnRequest: "No return items found in this request."
    });
}

            // Handle rejection.
            if (decision === "Rejected") {

                updatedRequest = await ReturnRequest.findOneAndUpdate(
                    {
                        _id: returnRequest._id,
                        status: "Requested"
                    },
                    {
                        $set: {
                            status: "Rejected",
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

                const selectedItemIds = returnRequest.items.map(  item => item.orderItemId);

const updatedItems = await OrderItem.updateMany(
    {
        _id: { $in: selectedItemIds },
        orderId: order._id,
        returnStatus: "Requested"
    },
    {
        $set: {
            returnStatus: "Rejected"
        }
    },
    {
        session,
        runValidators: true
    }
);

if (updatedItems.matchedCount !== selectedItemIds.length) {
    throw new ValidationError({
        item: "One or more return items were changed. Please refresh and try again."
    });
}

const updatedOrder = await Order.findOneAndUpdate(
    {
        _id: order._id
    },
    {
        $set: {
            returnStatus: "Rejected"
        }
    },
    {
        session,
        runValidators: true
    }
);

if (!updatedOrder) {
    throw new ValidationError({
        order: "Unable to update order return status."
    });
}


        return;       
                
                
            }

              
// APPROVAL: Validate selected return items.

const returnItemIds = returnRequest.items.map(item =>
    item.orderItemId.toString()
);

if (
    returnItemIds.length === 0 ||
    new Set(returnItemIds).size !== returnItemIds.length
) {
    throw new ValidationError({
        returnRequest: "Invalid or duplicate return items found."
    });
}

// Fetch selected items belonging to this order.
const orderItems = await OrderItem.find({
    _id: { $in: returnRequest.items.map(item => item.orderItemId) },
    orderId: order._id
})
    .select("_id itemTotal itemStatus returnStatus")
    .session(session)
    .lean();

if (orderItems.length !== returnItemIds.length) {
    throw new ValidationError({
        item: "One or more returned order items could not be found."
    });
}

// Validate every selected item.
for (const item of orderItems) {
    if (
        item.itemStatus !== "Delivered" ||
        item.returnStatus !== "Requested"
    ) {
        throw new ValidationError({
            item: "One or more items are not eligible for return approval."
        });
    }
}

let requestStatus;
let itemReturnStatus;

// Razorpay: Approve and refund to wallet.
if (["Razorpay", "WALLET"].includes(order.paymentMethod)) {

    if (order.paymentStatus !== "Paid") {
        throw new ValidationError({
            payment: "Payment must be completed before issuing a refund."
        });
    }

    let refundAmountPaise = 0;

    for (const item of orderItems) {

        if (
            !Number.isFinite(item.itemTotal) ||
            item.itemTotal <= 0
        ) {
            throw new ValidationError({
                amount: "Invalid return item amount."
            });
        }

        const itemAmountPaise = Math.round(item.itemTotal * 100);

        if (
            !Number.isSafeInteger(itemAmountPaise) ||
            itemAmountPaise <= 0 ||
            Math.abs(item.itemTotal * 100 - itemAmountPaise) > 0.000001
        ) {
            throw new ValidationError({
                amount: "Invalid return refund amount."
            });
        }

        refundAmountPaise += itemAmountPaise;

        if (!Number.isSafeInteger(refundAmountPaise)) {
            throw new ValidationError({
                amount: "Total return refund exceeds the allowed limit."
            });
        }
    }

    // Create idempotency key for this return request.
    const sortedItemIds = returnItemIds.sort().join(":");

    const itemHash = crypto
        .createHash("sha256")
        .update(sortedItemIds)
        .digest("hex");

    const returnRefundIdempotencyKey =
    `RETURN_REFUND:${returnRequest._id}`;

    // Credit wallet using the same transaction session.
    await creditWalletService(
        {
            userId: String(order.userId),
            amountPaise: refundAmountPaise,
            source: "RETURN_REFUND",
            referenceId: order._id,
            idempotencyKey: returnRefundIdempotencyKey,
            description: `Return refund for order ${order.orderId}`
        },
        session
    );

    requestStatus = "Refunded";
    itemReturnStatus = "Refunded";

} else if (order.paymentMethod === "COD") {

    // COD: Approve return without wallet refund.
    requestStatus = "Approved";
    itemReturnStatus = "Approved";

} else {

    throw new ValidationError({
        payment: "Unsupported payment method for return approval."
    });

}

// Update selected order items.
const updatedItems = await OrderItem.updateMany(
    {
        _id: { $in: returnRequest.items.map(item => item.orderItemId) },
        orderId: order._id,
        itemStatus: "Delivered",
        returnStatus: "Requested"
    },
    {
        $set: {
            returnStatus: itemReturnStatus
        }
    },
    {
        session,
        runValidators: true
    }
);

if (updatedItems.matchedCount !== returnItemIds.length) {
    throw new ValidationError({
        item: "One or more return items were changed. Please refresh and try again."
    });
}

// Update return request.
updatedRequest = await ReturnRequest.findOneAndUpdate(
    {
        _id: returnRequest._id,
        status: "Requested"
    },
    {
        $set: {
            status: requestStatus,
            rejectionReason: null,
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

// Update order-level return status.
const updatedOrder = await Order.findOneAndUpdate(
    {
        _id: order._id
    },
    {
        $set: {
            returnStatus: requestStatus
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

