
const mongoose = require("mongoose");

const Order = require("../models/orderModel");
const OrderItem = require("../models/orderItemModel");
const ReturnRequest = require("../models/returnRequestModel");

const ValidationError = require("../utils/validationError");

const RETURN_REASONS = [
    "Damaged product received",
    "Wrong product delivered",
    "Product packaging damaged",
    "Product quality issue",
    "Expired product received",
    "Missing product or quantity",
    "Other"
];

const createReturnRequestService = async (
    orderId,
    userId,
    requestData
) => {

    // Validate order ID
    if (
        typeof orderId !== "string" ||
        !/^NB[A-F0-9]{16}$/.test(orderId)
    ) {
        throw new ValidationError({
            order: "Invalid order ID."
        });
    }

    // Validate user ID
    if (
        typeof userId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(userId) ||
        !mongoose.isValidObjectId(userId)
    ) {
        throw new ValidationError({
            user: "Invalid customer information."
        });
    }

    
    
    
    

if (
    !requestData ||
    typeof requestData !== "object" ||
    Array.isArray(requestData)
) {
    throw new ValidationError({
        returnRequest: "Invalid return request."
    });
}

const allowedFields = ["items"];

const unexpectedFields = Object.keys(requestData).filter(
    field => !allowedFields.includes(field)
);

if (unexpectedFields.length > 0) {
    throw new ValidationError({
        returnRequest: "Invalid fields found in return request."
    });
}

const { items } = requestData;
    
    
    
    
    if (
        !Array.isArray(items) ||
        items.length === 0 ||
        items.length > 50
    ) {
        throw new ValidationError({
            items: "Please select at least one valid return item."
        });
    }

    const validatedItems = [];

    const selectedItemIds = new Set();

    for (const item of items) {

        if (!item || typeof item !== "object" || Array.isArray(item)) {
            throw new ValidationError({
                items: "Invalid return item information."
            });
        }

        const { orderItemId, reason, additionalDetails } = item;

        // Validate order item ID
        if (
            typeof orderItemId !== "string" ||
            !/^[a-fA-F0-9]{24}$/.test(orderItemId) ||
            !mongoose.isValidObjectId(orderItemId)
        ) {
            throw new ValidationError({
                items: "Invalid order item selected."
            });
        }

        // Prevent duplicate item selection
        const normalizedItemId = orderItemId.toLowerCase();

        if (selectedItemIds.has(normalizedItemId)) {
            throw new ValidationError({
                items: "The same product cannot be selected more than once."
            });
        }

        selectedItemIds.add(normalizedItemId);

        // Validate return reason
        if (
            typeof reason !== "string" ||
            !RETURN_REASONS.includes(reason)
        ) {
            throw new ValidationError({
                reason: "Please select a valid return reason for every product."
            });
        }

        // Validate additional details
        if (typeof additionalDetails !== "string") {
            throw new ValidationError({
                additionalDetails: "Additional details are required for every product."
            });
        }

        const trimmedDetails = additionalDetails.trim();

        if (
            trimmedDetails.length < 10 ||
            trimmedDetails.length > 500 ||
            /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(trimmedDetails)
        ) {
            throw new ValidationError({
                additionalDetails: "Additional details must be between 10 and 500 characters and cannot contain invalid characters."
            });
        }

        validatedItems.push({
            orderItemId: new mongoose.Types.ObjectId(orderItemId),
            reason,
            additionalDetails: trimmedDetails
        });
    }

    // Start MongoDB transaction
    const session = await mongoose.startSession();

    let returnRequest;

    try {

        await session.withTransaction(async () => {

            // Find the order belonging to the logged-in customer
            const order = await Order.findOne({
                orderId,
                userId
            })
            .select("_id")
            .session(session)
            .lean();

            if (!order) {
                throw new ValidationError({
                    order: "Order not found."
                });
            }

            // Fetch only the selected items belonging to this order
            const selectedOrderItems = await OrderItem.find({
                _id: {
                    $in: validatedItems.map(item => item.orderItemId)
                },
                orderId: order._id
            })
            .select("_id itemStatus returnStatus")
            .session(session)
            .lean();

            if (selectedOrderItems.length !== validatedItems.length) {
                throw new ValidationError({
                    items: "One or more selected products do not belong to this order."
                });
            }

            // Validate delivery and return eligibility
            for (const orderItem of selectedOrderItems) {

                if (orderItem.itemStatus !== "Delivered") {
                    throw new ValidationError({
                        items: "Only delivered products can be returned."
                    });
                }

                if (
                    !["Not Requested", "Rejected"].includes(
                        orderItem.returnStatus
                    )
                ) {
                    throw new ValidationError({
                        items: "One or more selected products already have an active or completed return."
                    });
                }
            }

            // Update only the selected order items
            const updateResult = await OrderItem.updateMany(
                {
                    _id: {
                        $in: validatedItems.map(item => item.orderItemId)
                    },
                    orderId: order._id,
                    itemStatus: "Delivered",
                    returnStatus: {
                        $in: ["Not Requested", "Rejected"]
                    }
                },
                {
                    $set: {
                        returnStatus: "Requested"
                    }
                },
                { session }
            );

            if (updateResult.modifiedCount !== validatedItems.length) {
                throw new ValidationError({
                    items: "Some selected products could not be submitted for return. Please refresh and try again."
                });
            }

            // Create a separate return request for this submission
            const createdRequests = await ReturnRequest.create(
                [{
                    orderId: order._id,
                    userId,
                    items: validatedItems,
                    status: "Requested",
                    requestedAt: new Date()
                }],
                { session }
            );

            returnRequest = createdRequests[0].toObject();

        });

        return returnRequest;

    } catch (error) {

        if (error.code === 11000) {
            throw new ValidationError({
                returnRequest: "This return request could not be created because of a duplicate record."
            });
        }

        throw error;

    } finally {

        await session.endSession();

    }
};

module.exports = { createReturnRequestService };
