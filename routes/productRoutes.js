
const express = require("express");

const router = express.Router();

const productController = require("../controllers/productController");
const productUpload = require("../middleware/productUpload");

const {
    isAdminAuthenticated
} = require("../middleware/adminMiddleware");

// CREATE PRODUCT
router.post(
    "/",
    isAdminAuthenticated,
    productUpload,
    productUpload.validateImages,
    productController.createProduct
);






// GET PRODUCTS
router.get(
    "/",
    isAdminAuthenticated,
    productController.getProducts
);

// GET PRODUCT BY ID
router.get(
    "/:productId",
    isAdminAuthenticated,
    productController.getProductById
);



router.put(
    "/:productId",
    isAdminAuthenticated,
    productUpload,
    productUpload.validateImages,
    productController.updateProduct
);


// DEACTIVATE PRODUCT
router.patch(
    "/:productId/deactivate",
    isAdminAuthenticated,
    productController.deactivateProduct
);



// RESTORE PRODUCT
router.patch(
    "/:productId/restore",
    isAdminAuthenticated,
    productController.restoreProduct
);





module.exports = router;
