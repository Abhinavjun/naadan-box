
const { createReturnRequestService } = require("../services/returnService");

const createReturnRequest = async (req, res, next) => {

    try {

        const userId = req.session.userId;
        const { orderId } = req.params;

        const returnRequest = await createReturnRequestService(
            orderId,
            userId,
            req.body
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
