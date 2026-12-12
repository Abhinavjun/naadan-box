
const Admin = require("../models/adminModel");

const isAdminAuthenticated = async (req, res, next) => {
    // Prevent browser caching of protected admin pages
    res.setHeader(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, proxy-revalidate"
    );
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");

    // Check whether an admin session exists
    if (!req.session?.adminId) {
        return handleUnauthorized(req, res);
    }

    try {
        const adminId = req.session.adminId;

        // Validate the admin ID before querying MongoDB
        if (
            typeof adminId !== "string" ||
            !/^[a-fA-F0-9]{24}$/.test(adminId)
        ) {
            return handleUnauthorized(req, res);
        }

        // Verify that the admin still exists and is active
        const admin = await Admin.findById(adminId)
            .select("_id isActive")
            .lean();

        if (!admin || admin.isActive !== true) {
            return handleUnauthorized(req, res);
        }

        // Admin is authenticated and active
        return next();

    } catch (error) {
        // Database or unexpected errors go to the error handler
        return next(error);
    }
};


// Handle missing, invalid, deleted or inactive admin sessions
const handleUnauthorized = (req, res) => {
    const isAjaxRequest =
        req.xhr ||
        req.get("X-Requested-With") === "XMLHttpRequest" ||
        req.get("Accept")?.includes("application/json");

    console.log("ADMIN SESSION INVALID:", {
        path: req.originalUrl,
        method: req.method
    });

    const respond = () => {
        res.clearCookie("naadan_admin_sid");

        if (isAjaxRequest) {
            return res.status(401).json({
                success: false,
                code: "ADMIN_SESSION_EXPIRED",
                message: "Your admin session has expired. Please log in again."
            });
        }

        return res.redirect("/admin/login");
    };

    // Destroy the session so an inactive or deleted admin
    // cannot continue using an old session
    if (req.session) {
        return req.session.destroy((error) => {
            if (error) {
                console.error("Admin session destruction error:", error);
                return res.status(500).json({
                    success: false,
                    message: "Unable to verify your admin session."
                });
            }

            return respond();
        });
    }

    return respond();
};

module.exports = { isAdminAuthenticated };
