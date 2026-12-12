
const express = require("express");

const router = express.Router();

const inventoryController = require("../controllers/inventoryController");

const {
    isAdminAuthenticated
} = require("../middleware/adminMiddleware");


// CREATE INVENTORY BATCH

router.post(
    "/variants/:variantId/batches",
    isAdminAuthenticated,
    inventoryController.createInventoryBatch
);


// GET INVENTORY BATCHES

router.get(
    "/variants/:variantId/batches",
    isAdminAuthenticated,
    inventoryController.getInventoryBatches
);


router.get(
    "/dashboard",
    isAdminAuthenticated,
    inventoryController.getInventoryDashboard
);



// UPDATE INVENTORY BATCH

router.patch(
    "/batches/:batchId",
    isAdminAuthenticated,
    inventoryController.updateInventoryBatch
);


// DEACTIVATE INVENTORY BATCH

router.patch(
    "/batches/:batchId/deactivate",
    isAdminAuthenticated,
    inventoryController.deactivateInventoryBatch
);


// RESTORE INVENTORY BATCH

router.patch(
    "/batches/:batchId/restore",
    isAdminAuthenticated,
    inventoryController.restoreInventoryBatch
);




module.exports = router;
