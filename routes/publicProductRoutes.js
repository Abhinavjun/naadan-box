
const express = require("express");

const router = express.Router();

const productController = require("../controllers/productController");

// PUBLIC PRODUCT LISTING
router.get(
    "/",
    productController.getPublicProducts
);



// PUBLIC PRODUCT VARIANTS
router.get(
    "/:productId/variants",
    productController.getPublicProductVariants
);



router.get(
    "/:productId/status",
    productController.getPublicProductStatus
);



// PUBLIC PRODUCT DETAILS
router.get(
    "/:productId",
    productController.getPublicProductById
);

module.exports = router;
