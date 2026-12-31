
const { getAdminReturnRequestsService, reviewReturnRequestService} = require("../services/adminReturnService");


// Load return requests
const loadReturnRequests = async (req, res, next) => {

    try {

        // Get return requests using search, filter and pagination
        const data = await getAdminReturnRequestsService(req.query);

        return res.render("admin/returnRequests", {
            pageTitle: "Return Management",
            admin: req.session.admin,
            activePage: "returns",
            ...data,
            search: req.query.search || "",
            status: req.query.status || "All"
        });

    } catch (error) {

        return next(error);

    }

};


// Approve or reject a return request
const reviewReturnRequest = async (req, res, next) => {

    try {

        const { returnRequestId } = req.params;

        const { decision, rejectionReason } = req.body;

        const updatedRequest = await reviewReturnRequestService(
            returnRequestId,
            decision,
            rejectionReason
        );

        return res.status(200).json({
            success: true,
            message: `Return request ${decision.toLowerCase()} successfully.`,
            returnRequest: updatedRequest
        });

    } catch (error) {

        return next(error);

    }

};


module.exports = {
    loadReturnRequests,
    reviewReturnRequest
};
