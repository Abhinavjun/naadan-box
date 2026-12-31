const express = require("express");



const {
    loadAdminLogin,
    adminLogin,
    adminLogout,
    loadAdminDashboard,
    loadUsers,
    updateUserBlockStatus,
    loadCustomerDetails,
    exportCustomers,
    loadCategories,
    loadAddCategory,
    loadCategoryDetails,
    loadEditCategory,
    loadProducts,
    loadAddProduct,
    loadProductDetails,
    loadEditProduct,
    loadProductVariants,
    loadInventory,
    loadInventoryDashboard,
    loadOrders, 
    loadOrderDetails ,
    updateOrderStatus,
    confirmCodPayment,
    cancelAdminOrder ,
    loadOffers ,
    loadAddOffer,
    loadEditOffer,
    loadCoupons,
    loadAddCoupon, 
    loadEditCoupon,
    loadSalesReport,
    exportSalesReportExcel
} = require("../controllers/adminController");


const {
    loadReturnRequests,
    reviewReturnRequest
} = require("../controllers/adminReturnController");


const {
    getAdminDashboard
} = require("../controllers/adminDashboardController");





const {
    isAdminAuthenticated
} = require("../middleware/adminMiddleware");

// # ROUTER
const router = express.Router();



 
// # CHECK ADMIN SESSION STATUS
router.get("/session-status", (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    if (req.session?.adminId) {
        return res.status(200).json({
            authenticated: true
        });
    }

    return res.status(401).json({
        authenticated: false,
        code: "ADMIN_SESSION_EXPIRED"
    });
});


// # ADMIN DASHBOARD


router.get("/orders", isAdminAuthenticated , loadOrders);

router.get("/orders/:orderId",isAdminAuthenticated , loadOrderDetails);

router.post(
    "/orders/:orderId/cancel",
    isAdminAuthenticated,
    cancelAdminOrder
);

router.post(
    "/orders/:orderId/items/:itemId/cancel",
    isAdminAuthenticated,
    cancelAdminOrder
);


router.patch ("/orders/:orderId/status", isAdminAuthenticated , updateOrderStatus);

router.patch("/orders/:orderId/payment/confirm", isAdminAuthenticated, confirmCodPayment);



// # ADMIN RETURN MANAGEMENT

// View return requests
router.get(
    "/return-requests",
    isAdminAuthenticated,
    loadReturnRequests
);

// Approve or reject a return request
router.post(
    "/return-requests/:returnRequestId/review",
    isAdminAuthenticated,
    reviewReturnRequest
);




// # EXPORT CUSTOMERS
router.get("/customers/export", isAdminAuthenticated, exportCustomers);


// # UPDATE CUSTOMER BLOCK STATUS
router.patch("/customers/:userId/block-status", isAdminAuthenticated,updateUserBlockStatus);

// # ADMIN USERS / CUSTOMERS
router.get("/customers", isAdminAuthenticated, loadUsers);

// # ADMIN LOGIN PAGE
router.get("/login", loadAdminLogin);

// # VIEW CUSTOMER
router.get("/customers/:userId", isAdminAuthenticated, loadCustomerDetails);

router.get(  "/categories",isAdminAuthenticated,loadCategories);

router.get(  "/categories/add", isAdminAuthenticated, loadAddCategory
);

router.get(  "/categories/:categoryId/edit",isAdminAuthenticated,   loadEditCategory);

router.get( "/categories/:categoryId",isAdminAuthenticated,loadCategoryDetails
);



router.get("/offers", isAdminAuthenticated , loadOffers);

router.get("/offers/add", isAdminAuthenticated, loadAddOffer);


router.get("/offers/:offerId/edit" , isAdminAuthenticated , loadEditOffer);

// INVENTORY DASHBOARD
router.get(
    "/inventory",
    isAdminAuthenticated,
    loadInventoryDashboard
);




// # ADMIN PRODUCTS



router.get("/products", isAdminAuthenticated, loadProducts);

router.get("/products/add", isAdminAuthenticated, loadAddProduct);

router.get(
    "/products/:productId/edit",
    isAdminAuthenticated,
    loadEditProduct
);


router.get(
    "/products/:productId/variants",
    isAdminAuthenticated,
    loadProductVariants
);


router.get(
    "/products/:productId/variants/:variantId/inventory",
    isAdminAuthenticated,
    loadInventory
);


router.get(
    "/products/:productId",
    isAdminAuthenticated,
    loadProductDetails
);

router.get("/coupons", isAdminAuthenticated , loadCoupons);

router.get(
    "/coupons/add",
    isAdminAuthenticated,
    loadAddCoupon
);


router.get(
    "/coupons/:couponId/edit",
    isAdminAuthenticated,
    loadEditCoupon
);



// SALES REPORTS
router.get(
    "/sales-reports",
    isAdminAuthenticated,
    loadSalesReport
);


router.get(
    "/sales-reports/export/excel",
    isAdminAuthenticated,
    exportSalesReportExcel
);



router.get(
    "/dashboard",
    isAdminAuthenticated,
    getAdminDashboard
);



// # ADMIN LOGIN
router.post("/login", adminLogin);

// # ADMIN LOGOUT
router.post("/logout", isAdminAuthenticated, adminLogout);

// # EXPORT ROUTER
module.exports = router;