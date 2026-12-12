
const multer = require("multer");
const ValidationError = require("../utils/validationError");

const errorHandler = (err, req, res, next) => {

    // If the response has already started, pass the error to Express.
    if (res.headersSent) {
        return next(err);
    }

    let statusCode = 500;
    let message = "Something went wrong. Please try again.";

    // 1. Handle Multer upload errors.
    if (err instanceof multer.MulterError) {

        if (err.code === "LIMIT_FILE_SIZE") {
            statusCode = 400;

            if (req.originalUrl.startsWith("/api/admin/categories")) {
                message = "Category image size must not exceed 5 MB.";
            } else if (req.originalUrl.startsWith("/api/admin/products")) {
                message = "Product image size must not exceed 5 MB.";
            } else {
                message = "Profile image size must not exceed 2 MB.";
            }

        } else if (err.code === "LIMIT_UNEXPECTED_FILE") {
            statusCode = 400;
            message = "Unexpected upload field.";

        } else if (err.code === "LIMIT_FILE_COUNT") {
            statusCode = 400;
            message = "Too many images uploaded.";

        } else {
            statusCode = 400;
            message = "Unable to process the uploaded file.";
        }
    }

    // 2. Handle image validation errors.
    else if (err.message === "INVALID_IMAGE_TYPE") {
        statusCode = 400;
        message = "Only JPG, JPEG, PNG and WebP images are allowed.";
    }

    else if (err.message === "INVALID_IMAGE_DIMENSIONS") {
        statusCode = 400;
        message = "Image dimensions are invalid or too large.";
    }

    else if (
        err.message === "INVALID_IMAGE_CONTENT" ||
        err.message === "Input file contains unsupported image format" ||
        err.message === "Input buffer contains unsupported image format"
    ) {
        statusCode = 400;
        message = "The uploaded image is invalid or corrupted.";
    }

// Handle custom ValidationError.
else if (err instanceof ValidationError) {
    statusCode = err.statusCode || 400;
    message = err.message;
}

// Handle Mongoose validation errors.
else if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Please check the information you entered and try again.";
}


    // 5. Handle invalid MongoDB ObjectIds.
    else if (err.name === "CastError") {
        statusCode = 400;
        message = "The requested information is invalid.";
    }
    
    
    // 6. Handle optimistic concurrency errors.
else if (err.name === "VersionError") {
    statusCode = 409;
    message = "This record was modified by another user. Please refresh and try again.";
}



    // 6. Handle application errors with an assigned HTTP status.
    else if (
        Number.isInteger(err.statusCode) &&
        err.statusCode >= 400 &&
        err.statusCode <= 599
    ) {
        statusCode = err.statusCode;

        if (statusCode === 400) {
            message = err.message || "Please check your information.";
        } else if (statusCode === 401) {
            message = "Please log in to continue.";
        } else if (statusCode === 403) {
            message = "You do not have permission to perform this action.";
        } else if (statusCode === 404) {
            message = err.message || "The requested information was not found.";
        } else if (statusCode === 409) {
            message = err.message || "This record already exists.";
        } else if (statusCode === 413) {
            message = "The uploaded file is too large.";
        } else if (statusCode === 429) {
            message = "Too many requests. Please try again later.";
        } else {
            message = "Something went wrong. Please try again.";
        }
    }

    // 7. Log errors for debugging.
    if (statusCode >= 500) {
        console.error("Unexpected application error:", err);
    } else {
        console.warn("Request error:", {
            statusCode,
            message: err.message
        });
    }

    // 8. Return JSON responses for API and AJAX requests.
    if (
        req.originalUrl.startsWith("/api/") ||
        req.originalUrl.startsWith("/profile/") || 
        req.accepts("json")
    ) {
        const response = {
    success: false,
    message
};



if (err instanceof ValidationError) {
    response.errors = err.errors;
}
return res.status(statusCode).json(response);
    }

    // 9. Return a normal response for browser requests.
    return res.status(statusCode).send(message);
};

module.exports = errorHandler;
