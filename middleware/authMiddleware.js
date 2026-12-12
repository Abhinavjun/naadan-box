
const User = require("../models/userModel");

// Identify API requests separately from browser page requests.
const isApiRequest = (req) => {
    const requestPath = req.originalUrl.split("?")[0];

    const browserPageRoutes = [
        "/api/cart/page",
        "/api/wishlist/page"
    ];

    if (browserPageRoutes.includes(requestPath)) {
        return false;
    }

    return requestPath === "/account-status" ||
        requestPath.startsWith("/api/");
};


// Clear invalid user session.
const destroyUserSession = (req, res, next, options = {}) => {
    const { statusCode = 401, code = "NOT_AUTHENTICATED", message = "Please log in to continue." } = options;

    if (!req.session) {
        res.clearCookie("naadan_user_sid");

        if (isApiRequest(req)) {
            return res.status(statusCode).json({
                success: false,
                code,
                message
            });
        }

        return res.redirect("/login");
    }

    return req.session.destroy((error) => {
        res.clearCookie("naadan_user_sid");

        if (error) {
            console.error("Session destruction error:", error);

            if (isApiRequest(req)) {
                return res.status(500).json({
                    success: false,
                    code: "SESSION_DESTROY_FAILED",
                    message: "Unable to complete your request. Please try again."
                });
            }

            return res.status(500).send(
                "Something went wrong. Please try again."
            );
        }

        if (isApiRequest(req)) {
            return res.status(statusCode).json({
                success: false,
                code,
                message
            });
        }

        return res.redirect("/login");
    });
};

const isAuthenticated = async (req, res, next) => {
    res.setHeader(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, proxy-revalidate"
    );
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");

  if (!req.session?.userId) {
    if (isApiRequest(req)) {
        return res.status(401).json({
            success: false,
            code: "NOT_AUTHENTICATED",
            message: "Please log in to continue."
        });
    }

    // Store a one-time notification for the login page.
    req.session.loginNotice = {
        type: "info",
        message: req.originalUrl.startsWith("/profile")
            ? "Please log in to access your profile."
            : "Please log in to continue."
    };

    // Save the session before redirecting.
    return req.session.save((error) => {
        if (error) {
            console.error("Login notification session error:", error);

            return res.status(500).send(
                "Something went wrong. Please try again."
            );
        }

        return res.redirect("/login");
    });
}

    try {
        const user = await User.findById(req.session.userId)
            .select("_id isBlocked")
            .lean();

        if (!user) {
            return destroyUserSession(req, res, next, {
                statusCode: 401,
                code: "USER_NOT_FOUND",
                message: "Your account could not be found. Please log in again."
            });
        }

        if (user.isBlocked) {
            return destroyUserSession(req, res, next, {
                statusCode: 403,
                code: "USER_BLOCKED",
                message: "Your account has been blocked by the administrator."
            });
        }

        return next();

    } catch (error) {
        console.error("Authentication check error:", error);

        if (isApiRequest(req)) {
            return res.status(500).json({
                success: false,
                code: "AUTH_CHECK_FAILED",
                message: "Unable to verify your account. Please try again."
            });
        }

        return res.status(500).send(
            "Something went wrong. Please try again."
        );
    }
};


const checkUserBlockStatus = async (req, res, next) => {
    if (!req.session?.userId) {
        return next();
    }

    try {
        const user = await User.findById(req.session.userId)
            .select("_id isBlocked")
            .lean();

        if (!user) {
            return destroyUserSession(req, res, next, {
                statusCode: 401,
                code: "USER_NOT_FOUND",
                message: "Your account could not be found. Please log in again."
            });
        }

        if (user.isBlocked) {
            return destroyUserSession(req, res, next, {
                statusCode: 403,
                code: "USER_BLOCKED",
                message: "Your account has been blocked by the administrator."
            });
        }

        req.userAccount = user;

        return next();

    } catch (error) {
        console.error("User block status check error:", error);
        return next(error);
    }
};


module.exports = {
    isAuthenticated , checkUserBlockStatus
};
