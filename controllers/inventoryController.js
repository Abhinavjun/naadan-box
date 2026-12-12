
const inventoryService = require("../services/inventoryService");
const ValidationError = require("../utils/validationError");

// Convert and validate pagination query parameters
const parsePaginationValue = (value, fieldName, defaultValue) => {

    if (value === undefined) {
        return defaultValue;
    }

    // Reject arrays, objects and non-string values
    if (
        typeof value !== "string" ||
        !/^[1-9]\d*$/.test(value)
    ) {
        throw new ValidationError({
            [fieldName]: `${fieldName} must be a positive whole number.`
        });
    }

    const number = Number(value);

    if (!Number.isSafeInteger(number)) {
        throw new ValidationError({
            [fieldName]: `${fieldName} is outside the allowed number range.`
        });
    }

    return number;
};


// CREATE INVENTORY BATCH
const createInventoryBatch = async (req, res, next) => {
    try {

        const inventoryBatch =
            await inventoryService.createInventoryBatchService(
                req.params.variantId,
                req.body
            );

        return res.status(201).json({
            success: true,
            message: "Inventory batch created successfully.",
            data: inventoryBatch
        });

    } catch (error) {
        return next(error);
    }
};


// GET INVENTORY BATCHES
const getInventoryBatches = async (req, res, next) => {
    try {

        const page = parsePaginationValue(
            req.query.page,
            "page",
            1
        );

        const limit = parsePaginationValue(
            req.query.limit,
            "limit",
            10
        );

        const status = req.query.status === undefined
            ? "all"
            : req.query.status;

        const result =
            await inventoryService.getInventoryBatchesService(
                req.params.variantId,
                status,
                page,
                limit
            );

        return res.status(200).json({
            success: true,
            message: "Inventory batches fetched successfully.",
            data: result
        });

    } catch (error) {
        return next(error);
    }
};


// UPDATE INVENTORY BATCH
const updateInventoryBatch = async (req, res, next) => {
    try {

        const inventoryBatch =
            await inventoryService.updateInventoryBatchService(
                req.params.batchId,
                req.body
            );

        return res.status(200).json({
            success: true,
            message: "Inventory batch updated successfully.",
            data: inventoryBatch
        });

    } catch (error) {
        return next(error);
    }
};


// DEACTIVATE INVENTORY BATCH
const deactivateInventoryBatch = async (req, res, next) => {
    try {

        const inventoryBatch =
            await inventoryService.deactivateInventoryBatchService(
                req.params.batchId
            );

        return res.status(200).json({
            success: true,
            message: "Inventory batch deactivated successfully.",
            data: inventoryBatch
        });

    } catch (error) {
        return next(error);
    }
};


// RESTORE INVENTORY BATCH
const restoreInventoryBatch = async (req, res, next) => {
    try {

        const inventoryBatch =
            await inventoryService.restoreInventoryBatchService(
                req.params.batchId
            );

        return res.status(200).json({
            success: true,
            message: "Inventory batch restored successfully.",
            data: inventoryBatch
        });

    } catch (error) {
        return next(error);
    }
};


// GET INVENTORY DASHBOARD
const getInventoryDashboard = async (req, res, next) => {
    try {

        const result =
            await inventoryService.getInventoryDashboardService();

        return res.status(200).json({
            success: true,
            message: "Inventory dashboard fetched successfully.",
            data: result
        });

    } catch (error) {
        return next(error);
    }
};


module.exports = {
    createInventoryBatch,
    getInventoryBatches,
    updateInventoryBatch,
    deactivateInventoryBatch,
    restoreInventoryBatch,
    getInventoryDashboard
};
