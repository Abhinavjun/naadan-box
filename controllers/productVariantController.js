
const productVariantService = require("../services/productVariantService");
const ValidationError = require("../utils/validationError");

// Handle field-specific validation errors.
const handleVariantError = (error, res, next) => {
    if (error instanceof ValidationError) {
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message,
            errors: error.errors
        });
    }

    return next(error);
};

// CREATE VARIANT
const createVariant = async (req, res, next) => {
    try {
        const variant = await productVariantService.createVariantService(
            req.params.productId,
            req.body
        );

        return res.status(201).json({
            success: true,
            message: "Product variant created successfully.",
            data: variant
        });
    } catch (error) {
        return handleVariantError(error, res, next);
    }
};

// GET VARIANTS
const getVariantsByProduct = async (req, res, next) => {
    try {
        const variants = await productVariantService.getVariantsByProductService(
            req.params.productId,
            req.query.status
        );

        return res.status(200).json({
            success: true,
            message: "Product variants fetched successfully.",
            data: variants
        });
    } catch (error) {
        return handleVariantError(error, res, next);
    }
};

// UPDATE VARIANT
const updateVariant = async (req, res, next) => {
    try {
        const variant = await productVariantService.updateVariantService(
            req.params.variantId,
            req.body
        );

        return res.status(200).json({
            success: true,
            message: "Product variant updated successfully.",
            data: variant
        });
    } catch (error) {
        return handleVariantError(error, res, next);
    }
};

// DEACTIVATE VARIANT
const deactivateVariant = async (req, res, next) => {
    try {
        const variant = await productVariantService.deactivateVariantService(
            req.params.variantId
        );

        return res.status(200).json({
            success: true,
            message: "Product variant deactivated successfully.",
            data: variant
        });
    } catch (error) {
        return handleVariantError(error, res, next);
    }
};

// RESTORE VARIANT
const restoreVariant = async (req, res, next) => {
    try {
        const variant = await productVariantService.restoreVariantService(
            req.params.variantId
        );

        return res.status(200).json({
            success: true,
            message: "Product variant restored successfully.",
            data: variant
        });
    } catch (error) {
        return handleVariantError(error, res, next);
    }
};

module.exports = {
    createVariant,
    getVariantsByProduct,
    updateVariant,
    deactivateVariant,
    restoreVariant
};
