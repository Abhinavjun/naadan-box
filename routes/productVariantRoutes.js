const express = require("express");
const router = express.Router();
const productVariantController = require("../controllers/productVariantController");
const { isAdminAuthenticated } = require("../middleware/adminMiddleware");



// CREATE PRODUCT VARIANT
router.post(
    "/products/:productId/variants",
    isAdminAuthenticated,
    productVariantController.createVariant
);

// GET PRODUCT VARIANTS
router.get(
    "/products/:productId/variants",
    isAdminAuthenticated,
    productVariantController.getVariantsByProduct
);

// UPDATE PRODUCT VARIANT
router.put(
    "/variants/:variantId",
    isAdminAuthenticated,
    productVariantController.updateVariant
);

// DEACTIVATE PRODUCT VARIANT
router.patch(
    "/variants/:variantId/deactivate",
    isAdminAuthenticated,
    productVariantController.deactivateVariant
);

// RESTORE PRODUCT VARIANT
router.patch(
    "/variants/:variantId/restore",
    isAdminAuthenticated,
    productVariantController.restoreVariant
);

module.exports = router;