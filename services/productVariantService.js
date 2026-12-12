
const mongoose = require("mongoose");
const Product = require("../models/productModel");
const ProductVariant = require("../models/productVariantModel");
const ValidationError = require("../utils/validationError");

// Reject request properties that this service does not support.
const validateAllowedFields = (data, allowedFields) => {
    const unexpectedFields = Object.keys(data).filter(
        (field) => !allowedFields.includes(field)
    );

    if (unexpectedFields.length) {
        throw new ValidationError({
            variant: `Unexpected field(s): ${unexpectedFields.join(", ")}.`
        });
    }
};

// Keep variant-name rules identical for create and update.

const validateVariantName = (value) => {
    if (typeof value !== "string") {
        throw new ValidationError({
            variantName: "Variant name must be a string."
        });
    }

    // Reject control characters before normalizing whitespace.
    if (/[\u0000-\u001F\u007F]/.test(value)) {
        throw new ValidationError({
            variantName: "Variant name contains invalid characters."
        });
    }

    // Remove leading/trailing spaces and normalize repeated spaces.
    const formattedName = value.trim().replace(/ +/g, " ");

    if (!formattedName) {
        throw new ValidationError({
            variantName: "Variant name is required."
        });
    }

    if (formattedName.length > 30) {
        throw new ValidationError({
            variantName: "Variant name cannot exceed 30 characters."
        });
    }

    return formattedName;
};


// Keep price rules identical for create and update, and match the model limit.
const validateVariantPrice = (value) => {
    if (
        (typeof value !== "number" && typeof value !== "string") ||
        (typeof value === "string" && !value.trim())
    ) {
        throw new ValidationError({
            price: "Selling price is required."
        });
    }

    const pricingString = String(value).trim();

    if (!/^\d+(\.\d{1,2})?$/.test(pricingString)) {
        throw new ValidationError({
            price: "Enter a valid price with a maximum of 2 decimal places."
        });
    }

    const formattedPrice = Number(pricingString);

    if (!Number.isFinite(formattedPrice)) {
        throw new ValidationError({
            price: "Enter a valid finite price."
        });
    }

    if (formattedPrice < 0.01 || formattedPrice > 99999999) {
        throw new ValidationError({
            price: "Price must be between ₹0.01 and ₹99,999,999."
        });
    }

    return formattedPrice;
};





const validateMinimumSellingPrice = (value, price) =>{
    
    if( (typeof value !== "number" && typeof value !== "string") || (typeof value === "string" && !value.trim())) {
        throw new ValidationError({minimumSellingPrice : "Minimum selling price is required."});
    }
    
    
    const pricingString = String(value).trim();
    
      if (!/^\d+(\.\d{1,2})?$/.test(pricingString)) {
        throw new ValidationError({
            minimumSellingPrice: "Enter a valid minimum selling price with a maximum of 2 decimal places."
        });
    }
    
    
    const minimumSellingPrice = Number(pricingString);
    
    
    if(!Number.isFinite(minimumSellingPrice) || minimumSellingPrice < 0.01 || minimumSellingPrice > price) {
        throw new ValidationError({minimumSellingPrice : "Minimum selling price must be greater than zero and cannot exceed the variant price"})
        
    }
   
    return minimumSellingPrice;
    

    
};









// Require a MongoDB ObjectId in its standard 24-character hexadecimal form.
const validateObjectId = (value, fieldName, label) => {
    if (
        typeof value !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(value.trim())
    ) {
        throw new ValidationError({
            [fieldName]: `Invalid ${label}.`
        });
    }

    return value.trim();
};

// Translate MongoDB duplicate-key errors into a field-specific validation error.
const handleDuplicateVariantError = (error, message) => {
    if (error && error.code === 11000) {
        throw new ValidationError({
            variantName: message
        });
    }

    throw error;
};

const createVariantService = async (productId, variantData) => {
    // VALIDATE VARIANT DATA
    if (
        !variantData ||
        typeof variantData !== "object" ||
        Array.isArray(variantData)
    ) {
        throw new ValidationError({
            variant: "Invalid variant data."
        });
    }

    validateAllowedFields(variantData, ["variantName", "price","minimumSellingPrice"]);

    const formattedVariantName = validateVariantName(variantData.variantName);
    const formattedPrice = validateVariantPrice(variantData.price);
    const minimumSellingPrice = validateMinimumSellingPrice(variantData.minimumSellingPrice , formattedPrice);

    // VALIDATE PRODUCT ID
    productId = validateObjectId(productId, "productId", "product ID");

    // CHECK PRODUCT
    const product = await Product.findById(productId).select("_id isActive");

    if (!product) {
        throw new ValidationError({
            productId: "Product not found."
        });
    }

    if (!product.isActive) {
        throw new ValidationError({
            productId: "Cannot add variants to an inactive product."
        });
    }

    // CREATE VARIANT AND UPDATE PRODUCT PRICE RANGE
    let newVariant;
    const session = await mongoose.startSession();

    try {
        await session.withTransaction(async () => {
            newVariant = new ProductVariant({
                productId: product._id,
                variantName: formattedVariantName,
                price: formattedPrice,
                minimumSellingPrice
            });

            await newVariant.save({ session });

            // GET ALL ACTIVE VARIANT PRICES
            const variants = await ProductVariant.find({
                productId: product._id,
                isActive: true
            })
                .select("price -_id")
                .session(session)
                .lean();

            // CALCULATE MINIMUM AND MAXIMUM PRICE
            const prices = variants.map((variant) => variant.price);
            const minPrice = Math.min(...prices);
            const maxPrice = Math.max(...prices);

            // UPDATE PARENT PRODUCT
            const updatedProduct = await Product.findOneAndUpdate(
                {
                    _id: product._id,
                    isActive: true
                },
                {
                    minPrice,
                    maxPrice
                },
                {
                    new: true,
                    runValidators: true,
                    session
                }
            );

            if (!updatedProduct) {
                throw new ValidationError({
                    productId: "Product is inactive or no longer exists."
                });
            }
        });
    } catch (error) {
        handleDuplicateVariantError(
            error,
            "Variant already exists for this product."
        );
    } finally {
        await session.endSession();
    }

    return newVariant;
};

const getVariantsByProductService = async (productId, status = "all") => {
    // VALIDATE PRODUCT ID
    productId = validateObjectId(productId, "productId", "product ID");

    const product = await Product.findById(productId).select("_id");

    if (!product) {
        throw new ValidationError({
            productId: "Product not found."
        });
    }

    // VALIDATE STATUS FILTER
    if (typeof status !== "string") {
        throw new ValidationError({
            status: "Invalid variant status."
        });
    }

    status = status.trim().toLowerCase();

    const allowedStatuses = ["all", "active", "inactive"];

    if (!allowedStatuses.includes(status)) {
        throw new ValidationError({
            status: "Choose all, active or inactive variants."
        });
    }

    const query = {
        productId: product._id
    };

    if (status === "active") {
        query.isActive = true;
    } else if (status === "inactive") {
        query.isActive = false;
    }

    const variants = await ProductVariant.find(query)
        .select("variantName price minimumSellingPrice isActive createdAt updatedAt")
        .sort({ createdAt: -1, _id: -1 })
        .lean();

    return variants;
};







const updateVariantService = async (variantId, variantData) => {
    // VALIDATE VARIANT DATA
    if (
        !variantData ||
        typeof variantData !== "object" ||
        Array.isArray(variantData)
    ) {
        throw new ValidationError({
            variant: "Invalid variant data."
        });
    }

    validateAllowedFields(variantData, ["variantName", "price" ,"minimumSellingPrice"]);

    // VALIDATE VARIANT ID
    variantId = validateObjectId(variantId, "variantId", "variant ID");

    // VALIDATE UPDATED VALUES
    const formattedVariantName = validateVariantName(variantData.variantName);
    const formattedPrice = validateVariantPrice(variantData.price);
    const minimumSellingPrice = validateMinimumSellingPrice( variantData.minimumSellingPrice, formattedPrice);
    

    // CHECK VARIANT
    const variant = await ProductVariant.findById(variantId);

    if (!variant) {
        throw new ValidationError({
            variantId: "Variant not found."
        });
    }

    if (!variant.isActive) {
        throw new ValidationError({
            variantId: "Cannot update an inactive variant."
        });
    }

    // CHECK PARENT PRODUCT
    const product = await Product.findById(variant.productId)
        .select("_id isActive");

    if (!product) {
        throw new ValidationError({
            productId: "Product not found."
        });
    }

    if (!product.isActive) {
        throw new ValidationError({
            productId: "Cannot update variants of an inactive product."
        });
    }

    let updatedVariant;
    const session = await mongoose.startSession();

    try {
        await session.withTransaction(async () => {
            // GET THE LATEST ACTIVE VARIANT
            const variantToUpdate = await ProductVariant.findOne({
                _id: variantId,
                isActive: true
            }).session(session);

            if (!variantToUpdate) {
                throw new ValidationError({
                    variantId: "Variant is inactive or no longer exists."
                });
            }

            // UPDATE VARIANT DETAILS
            variantToUpdate.variantName = formattedVariantName;
            variantToUpdate.price = formattedPrice;
            variantToUpdate.minimumSellingPrice = minimumSellingPrice;

            updatedVariant = await variantToUpdate.save({ session });

            // GET ACTIVE VARIANT PRICES
            const variants = await ProductVariant.find({
                productId: product._id,
                isActive: true
            })
                .select("price -_id")
                .session(session)
                .lean();

            // CALCULATE PRICE RANGE
            const prices = variants.map((variantItem) => variantItem.price);
            const minPrice = Math.min(...prices);
            const maxPrice = Math.max(...prices);

            // UPDATE PARENT PRODUCT
            const updatedProduct = await Product.findOneAndUpdate(
                {
                    _id: product._id,
                    isActive: true
                },
                {
                    minPrice,
                    maxPrice
                },
                {
                    new: true,
                    runValidators: true,
                    session
                }
            );

            if (!updatedProduct) {
                throw new ValidationError({
                    productId: "Product is inactive or no longer exists."
                });
            }
        });
    } catch (error) {
        handleDuplicateVariantError(
            error,
            "Variant name already exists for this product."
        );
    } finally {
        await session.endSession();
    }

    return updatedVariant;
};

const deactivateVariantService = async (variantId) => {
    // VALIDATE VARIANT ID
    variantId = validateObjectId(variantId, "variantId", "variant ID");

    // CHECK VARIANT
    const variant = await ProductVariant.findById(variantId);

    if (!variant) {
        throw new ValidationError({
            variantId: "Variant not found."
        });
    }

    if (!variant.isActive) {
        throw new ValidationError({
            variantId: "Variant is already inactive."
        });
    }

    // START TRANSACTION
    let updatedVariant;
    const session = await mongoose.startSession();

    try {
        await session.withTransaction(async () => {
            // GET LATEST ACTIVE VARIANT
            const variantToDeactivate = await ProductVariant.findOne({
                _id: variantId,
                isActive: true
            }).session(session);

            if (!variantToDeactivate) {
                throw new ValidationError({
                    variantId: "Variant is already inactive or no longer exists."
                });
            }

            // CHECK PARENT PRODUCT
            const product = await Product.findById(
                variantToDeactivate.productId
            )
                .select("_id")
                .session(session);

            if (!product) {
                throw new ValidationError({
                    productId: "Product not found."
                });
            }

            // DEACTIVATE VARIANT
            variantToDeactivate.isActive = false;
            updatedVariant = await variantToDeactivate.save({ session });

            // GET REMAINING ACTIVE VARIANT PRICES
            const variants = await ProductVariant.find({
                productId: product._id,
                isActive: true
            })
                .select("price -_id")
                .session(session)
                .lean();

            // RECALCULATE PRODUCT PRICE RANGE
            let minPrice = null;
            let maxPrice = null;

            if (variants.length > 0) {
                const prices = variants.map((variantItem) => variantItem.price);
                minPrice = Math.min(...prices);
                maxPrice = Math.max(...prices);
            }

            // UPDATE PARENT PRODUCT
            const updatedProduct = await Product.findByIdAndUpdate(
                product._id,
                {
                    minPrice,
                    maxPrice
                },
                {
                    new: true,
                    runValidators: true,
                    session
                }
            );

            if (!updatedProduct) {
                throw new ValidationError({
                    productId: "Product no longer exists."
                });
            }
        });
    } finally {
        await session.endSession();
    }

    return updatedVariant;
};





const restoreVariantService = async (variantId) => {
    // VALIDATE VARIANT ID
    variantId = validateObjectId(variantId, "variantId", "variant ID");

    // START TRANSACTION
    let restoredVariant;
    const session = await mongoose.startSession();

    try {
        await session.withTransaction(async () => {
            // GET INACTIVE VARIANT
            const variant = await ProductVariant.findOne({
                _id: variantId,
                isActive: false
            }).session(session);

            if (!variant) {
                const existingVariant = await ProductVariant.findById(
                    variantId
                ).session(session);

                if (!existingVariant) {
                    throw new ValidationError({
                        variantId: "Variant not found."
                    });
                }

                throw new ValidationError({
                    variantId: "Variant is already active."
                });
            }

            // CHECK PARENT PRODUCT
            const product = await Product.findOne({
                _id: variant.productId,
                isActive: true
            })
                .select("_id")
                .session(session);

            if (!product) {
                throw new ValidationError({
                    productId: "Product not found or inactive."
                });
            }

            // RESTORE VARIANT
            variant.isActive = true;
            restoredVariant = await variant.save({ session });

            // GET ALL ACTIVE VARIANTS
            const variants = await ProductVariant.find({
                productId: product._id,
                isActive: true
            })
                .select("price -_id")
                .session(session)
                .lean();

            // RECALCULATE PRODUCT PRICE RANGE
            const prices = variants.map((variantItem) => variantItem.price);
            const minPrice = Math.min(...prices);
            const maxPrice = Math.max(...prices);

            // UPDATE PARENT PRODUCT
            const updatedProduct = await Product.findOneAndUpdate(
                {
                    _id: product._id,
                    isActive: true
                },
                {
                    minPrice,
                    maxPrice
                },
                {
                    new: true,
                    runValidators: true,
                    session
                }
            );

            if (!updatedProduct) {
                throw new ValidationError({
                    productId: "Product is inactive or no longer exists."
                });
            }
        });
    } catch (error) {
        handleDuplicateVariantError(
            error,
            "Variant already exists for this product."
        );
    } finally {
        await session.endSession();
    }

    return restoredVariant;
};

module.exports = {
    createVariantService,
    getVariantsByProductService,
    updateVariantService,
    deactivateVariantService,
    restoreVariantService
};
