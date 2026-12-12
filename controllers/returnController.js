
const { createReturnRequestService } = require("../services/returnService");

const ValidationError = require("../utils/validationError");


const createReturnRequest = async (req, res, next) => {

    try {

        const userId = req.session.userId;

        const { orderId } = req.params;


        // Validate request body
        if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
            throw new ValidationError({
                returnRequest: "Invalid return request."
            });
        }


        // Allow only the required fields
        const allowedFields = ["reason", "additionalDetails"];

        const unexpectedFields = Object.keys(req.body).filter(
            field => !allowedFields.includes(field)
        );


        if (unexpectedFields.length > 0) {
            throw new ValidationError({
                returnRequest: "Invalid fields found in return request."
            });
        }


        // Extract return request details
        const { reason, additionalDetails } = req.body;


        // Create return request
        const returnRequest = await createReturnRequestService(
            orderId,
            userId,
            reason,
            additionalDetails
        );


        return res.status(201).json({
            success: true,
            message: "Return request submitted successfully.",
            returnRequest
        });


    } catch (error) {

        return next(error);

    }

};


module.exports = { createReturnRequest };
