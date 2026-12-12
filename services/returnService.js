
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
    reason,
    additionalDetails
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


    // Validate selected return reason
    if (
        typeof reason !== "string" ||
        !RETURN_REASONS.includes(reason)
    ) {
        throw new ValidationError({
            reason: "Please select a valid return reason."
        });
    }


    // Validate additional details
    if (typeof additionalDetails !== "string") {
        throw new ValidationError({
            additionalDetails: "Additional details are required."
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


    const session = await mongoose.startSession();

    let returnRequest;

    try {

        await session.withTransaction(async () => {

            // Find the customer's order
            const order = await Order.findOne({
                orderId,
                userId
            })
                .select("_id orderStatus")
                .session(session)
                .lean();


            if (!order) {
                throw new ValidationError({
                    order: "Order not found."
                });
            }


            // Only delivered orders are eligible
            if (order.orderStatus !== "Delivered") {
                throw new ValidationError({
                    status: "Return can only be requested after order delivery."
                });
            }


            // Fetch all order items
            const orderItems = await OrderItem.find({
                orderId: order._id
            })
                .select("_id itemStatus")
                .session(session)
                .lean();


            if (!orderItems || orderItems.length === 0) {
                throw new ValidationError({
                    order: "Order items not found."
                });
            }


            // All items must be delivered for a full-order return
            const allItemsDelivered = orderItems.every(
                item => item.itemStatus === "Delivered"
            );


            if (!allItemsDelivered) {
                throw new ValidationError({
                    status: "A return can only be requested when all order items are delivered."
                });
            }


            // Check whether a return request already exists
            const existingRequest = await ReturnRequest.findOne({
                orderId: order._id
            }).session(session);


            if (existingRequest) {

                // Only rejected requests can be resubmitted
                if (existingRequest.status !== "Rejected") {
                    throw new ValidationError({
                        returnRequest: "A return request already exists for this order."
                    });
                }


                // Preserve the previous rejected request
                const previousRequest = {
                    reason: existingRequest.reason,
                    additionalDetails: existingRequest.additionalDetails,
                    status: existingRequest.status,
                    rejectionReason: existingRequest.rejectionReason,
                    requestedAt: existingRequest.requestedAt,
                    reviewedAt: existingRequest.reviewedAt
                };


                // Update the existing request and preserve history
                returnRequest = await ReturnRequest.findOneAndUpdate(
                    {
                        _id: existingRequest._id,
                        status: "Rejected"
                    },
                    {
                        $set: {
                            reason,
                            additionalDetails: trimmedDetails,
                            status: "Requested",
                            rejectionReason: null,
                            requestedAt: new Date(),
                            reviewedAt: null
                        },
                        $push: {
                            requestHistory: previousRequest
                        }
                    },
                    {
                        new: true,
                        runValidators: true,
                        session
                    }
                ).lean();


                if (!returnRequest) {
                    throw new ValidationError({
                        returnRequest: "Return request was changed by another request. Please try again."
                    });
                }


            } else {

                // Create the first return request
                const createdRequests = await ReturnRequest.create(
                    [{
                        orderId: order._id,
                        userId,
                        reason,
                        additionalDetails: trimmedDetails,
                        status: "Requested",
                        requestedAt: new Date()
                    }],
                    { session }
                );


                returnRequest = createdRequests[0].toObject();

            }

        });


        return returnRequest;


    } catch (error) {

        // Handle duplicate return request
        if (error.code === 11000) {
            throw new ValidationError({
                returnRequest: "A return request already exists for this order."
            });
        }

        throw error;


    } finally {

        await session.endSession();

    }

};


module.exports = { createReturnRequestService };
