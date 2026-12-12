const InventoryBatch = require("../models/inventoryBatchModel");
const Product = require("../models/productModel");
const Category = require("../models/categoryModel");
const mongoose = require("mongoose");

const ProductVariant = require("../models/productVariantModel");
const ValidationError = require("../utils/validationError");

const LOW_STOCK_THRESHOLD = 10;
const EXPIRING_SOON_DAYS = 30;



// VALIDATE ALLOWED FIELDS
const validateAllowedFields = (data, allowedFields) => {
    const unexpectedFields = Object.keys(data).filter(
        (field) => !allowedFields.includes(field)
    );

    if (unexpectedFields.length > 0) {
        throw new ValidationError({
            inventoryBatch: `Unexpected field(s): ${unexpectedFields.join(", ")}.`
        });
    }
};

// VALIDATE OBJECT ID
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




const createInventoryBatchService = async (variantId, batchData) => {

    // 1. Validate variant ID
    variantId = validateObjectId(
        variantId,
        "variantId",
        "product variant ID"
    );

    // 2. Validate request body
    if (
        !batchData ||
        typeof batchData !== "object" ||
        Array.isArray(batchData)
    ) {
        throw new ValidationError({
            inventoryBatch: "Invalid inventory batch data."
        });
    }

    // 3. Validate allowed fields
    validateAllowedFields(batchData, [
        "batchNumber",
        "quantity",
        "manufacturedAt"
    ]);

    const { batchNumber, quantity, manufacturedAt } = batchData;

    // 4. Validate batch number
    if (typeof batchNumber !== "string") {
        throw new ValidationError({
            batchNumber: "Batch number must be a string."
        });
    }

    if (/[\u0000-\u001F\u007F]/.test(batchNumber)) {
        throw new ValidationError({
            batchNumber: "Batch number contains invalid characters."
        });
    }

    const normalizedBatchNumber = batchNumber
        .trim()
        .replace(/\s+/g, " ");

    if (!normalizedBatchNumber) {
        throw new ValidationError({
            batchNumber: "Batch number is required."
        });
    }

    if (normalizedBatchNumber.length > 50) {
        throw new ValidationError({
            batchNumber: "Batch number cannot exceed 50 characters."
        });
    }

    // 5. Validate quantity
    if (
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        quantity > 1000000
    ) {
        throw new ValidationError({
            quantity: "Quantity must be a whole number between 1 and 1000000."
        });
    }

    // 6. Validate manufacturing date format
    if (
        typeof manufacturedAt !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(manufacturedAt)
    ) {
        throw new ValidationError({
            manufacturedAt: "Manufacturing date must be in YYYY-MM-DD format."
        });
    }

    const [year, month, day] = manufacturedAt.split("-").map(Number);

    if (year < 2000 || year > 9999) {
        throw new ValidationError({
            manufacturedAt: "Manufacturing year must be between 2000 and 9999."
        });
    }

    // 7. Validate actual calendar date
    const manufacturedDate = new Date(
        Date.UTC(year, month - 1, day)
    );

    if (
        manufacturedDate.getUTCFullYear() !== year ||
        manufacturedDate.getUTCMonth() !== month - 1 ||
        manufacturedDate.getUTCDate() !== day
    ) {
        throw new ValidationError({
            manufacturedAt: "Please enter a valid manufacturing date."
        });
    }

    // 8. Get today's date at UTC midnight
    const now = new Date();

    const todayDate = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate()
    ));

    // 9. Prevent future manufacturing dates
    if (manufacturedDate > todayDate) {
        throw new ValidationError({
            manufacturedAt: "Manufacturing date cannot be in the future."
        });
    }

    // 10. Calculate expiry date (six calendar months)
    const expiryMonthIndex = month - 1 + 6;

    const expiryYear = year + Math.floor(expiryMonthIndex / 12);
    const expiryMonth = expiryMonthIndex % 12;

    // Handle month-end dates such as August 31
    const lastDayOfExpiryMonth = new Date(
        Date.UTC(expiryYear, expiryMonth + 1, 0)
    ).getUTCDate();

    const expiryDay = Math.min(
        day,
        lastDayOfExpiryMonth
    );

    const expiryDate = new Date(
        Date.UTC(expiryYear, expiryMonth, expiryDay)
    );

    // 11. Prevent creating already expired batches
    if (expiryDate <= todayDate) {
        throw new ValidationError({
            manufacturedAt: "Cannot create an already expired inventory batch."
        });
    }

    // 12. Check active product variant
    const variant = await ProductVariant.findOne({
        _id: variantId,
        isActive: true
    }).select("_id productId");

    if (!variant) {
        throw new ValidationError({
            variantId: "Active product variant not found."
        });
    }

    // 13. Check active parent product
    const product = await Product.findOne({
        _id: variant.productId,
        isActive: true
    }).select("_id categoryId");

    if (!product) {
        throw new ValidationError({
            inventoryBatch: "Cannot create inventory for an inactive product."
        });
    }

    // 14. Check active category
    const category = await Category.findOne({
        _id: product.categoryId,
        isActive: true
    }).select("_id");

    if (!category) {
        throw new ValidationError({
            inventoryBatch: "Cannot create inventory for an inactive category."
        });
    }

    // 15. Create and save inventory batch
    try {

        const inventoryBatch = new InventoryBatch({
            variantId: variant._id,
            batchNumber: normalizedBatchNumber,
            quantity,
            manufacturedAt: manufacturedDate,
            expiryDate
        });

        await inventoryBatch.save();

        return inventoryBatch;

    } catch (error) {

        // Handle duplicate batch number
        if (error.code === 11000) {
            throw new ValidationError({
                batchNumber: "This batch number already exists for this product variant."
            });
        }

        throw error;
    }
};



const getInventoryBatchesService = async (
    variantId,
    status = "all",
    page = 1,
    limit = 10
) => {

    // 1. Validate variant ID
    variantId = validateObjectId(
        variantId,
        "variantId",
        "product variant ID"
    );

    // 2. Validate status
    if (typeof status !== "string") {
        throw new ValidationError({
            status: "Invalid inventory status."
        });
    }

    status = status.trim().toLowerCase();

    const allowedStatuses = ["all", "active", "inactive"];

    if (!allowedStatuses.includes(status)) {
        throw new ValidationError({
            status: "Status must be all, active or inactive."
        });
    }

    // 3. Validate page
    if (!Number.isSafeInteger(page) || page < 1) {
        throw new ValidationError({
            page: "Page must be a positive whole number."
        });
    }

    // 4. Validate limit
    if (
        !Number.isSafeInteger(limit) ||
        limit < 1 ||
        limit > 100
    ) {
        throw new ValidationError({
            limit: "Limit must be between 1 and 100."
        });
    }

    // 5. Calculate skip
    const skip = (page - 1) * limit;

    if (!Number.isSafeInteger(skip)) {
        throw new ValidationError({
            page: "Invalid pagination page."
        });
    }

    // 6. Check whether the product variant exists
    const variant = await ProductVariant.findById(variantId)
        .select("_id")
        .lean();

    if (!variant) {
        throw new ValidationError({
            variantId: "Product variant not found."
        });
    }

    // 7. Build inventory query
    const query = {
        variantId: variant._id
    };

    if (status === "active") {
        query.isActive = true;
    } else if (status === "inactive") {
        query.isActive = false;
    }

    // 8. Fetch batches and total count
    const [inventoryBatches, totalBatches] = await Promise.all([

        InventoryBatch.find(query)
            .sort({ expiryDate: 1, _id: 1 })
            .skip(skip)
            .limit(limit)
            .lean(),

        InventoryBatch.countDocuments(query)

    ]);

    // 9. Calculate total pages
    const totalPages = Math.ceil(totalBatches / limit);

    // 10. Validate requested page
    if (
        (totalPages === 0 && page > 1) ||
        (totalPages > 0 && page > totalPages)
    ) {
        throw new ValidationError({
            page: "Requested inventory page does not exist."
        });
    }

    // 11. Return inventory batches with pagination
    return {
        inventoryBatches,

        pagination: {
            currentPage: page,
            totalPages,
            totalBatches,
            limit,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1
        }
    };
};








const getEligibleStockService = async (variantId, expectedDeliveryDate,session = null) => {

    // 1. Validate variant ID
    variantId = validateObjectId(
        variantId,
        "variantId",
        "product variant ID"
    );

    // 2. Validate expected delivery date format
    if (
        typeof expectedDeliveryDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(expectedDeliveryDate)
    ) {
        throw new ValidationError({
            expectedDeliveryDate: "Expected delivery date must be in YYYY-MM-DD format."
        });
    }

    // 3. Extract date values
    const [year, month, day] = expectedDeliveryDate.split("-").map(Number);

    if (year < 2000 || year > 9999) {
        throw new ValidationError({
            expectedDeliveryDate: "Invalid expected delivery year."
        });
    }

    // 4. Validate actual calendar date
    const deliveryDate = new Date(
        Date.UTC(year, month - 1, day)
    );

    if (
        deliveryDate.getUTCFullYear() !== year ||
        deliveryDate.getUTCMonth() !== month - 1 ||
        deliveryDate.getUTCDate() !== day
    ) {
        throw new ValidationError({
            expectedDeliveryDate: "Please enter a valid expected delivery date."
        });
    }

    // 5. Prevent past delivery dates
    const now = new Date();

    const todayDate = new Date(
        Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth(),
            now.getUTCDate()
        )
    );

    if (deliveryDate < todayDate) {
        throw new ValidationError({
            expectedDeliveryDate: "Expected delivery date cannot be in the past."
        });
    }

    // 6. Calculate minimum required expiry date (60 days)
    const minimumExpiryDate = new Date(deliveryDate);

    minimumExpiryDate.setUTCDate(
        minimumExpiryDate.getUTCDate() + 60
    );

    // 7. Check active product variant
    const variantQuery  =  ProductVariant.findOne({
        _id: variantId,
        isActive: true
    });
    
    if(session) {
        variantQuery.session(session);
    
    }
    
    const variant = await variantQuery;
    

    if (!variant) {
        throw new ValidationError({
            variantId: "Active product variant not found."
        });
    }

    // 8. Check active parent product
    const productQuery =  Product.findOne({
        _id: variant.productId,
        isActive: true
    }).select("categoryId");
    
    if(session) {
        productQuery.session(session);
    }
    
    
    const product = await productQuery;

    if (!product) {
        throw new ValidationError({
            inventory: "Product is inactive or unavailable."
        });
    }

    // 9. Check active category
    const categoryQuery = Category.findOne({
        _id: product.categoryId,
        isActive: true
    }).select("_id");
    
    if(session) {
        categoryQuery.session(session)
    }
    
    const category = await categoryQuery;

    if (!category) {
        throw new ValidationError({
            inventory: "Product category is inactive or unavailable."
        });
    }

    // 10. Find eligible inventory batches
    const eligibleBatchesQuery =  InventoryBatch.find({
        variantId: variant._id,
        isActive: true,
        quantity: { $gt: 0 },

        // Must expire AFTER the minimum expiry date
        expiryDate: { $gte: minimumExpiryDate }
    })
        .select("batchNumber quantity expiryDate")
        .sort({ expiryDate: 1, _id: 1 })
        .lean();
        
        
        if(session) {
            eligibleBatchesQuery.session(session);
        }
        
        const eligibleBatches = await eligibleBatchesQuery;

    // 11. Validate and calculate total eligible stock
    let totalEligibleStock = 0;

    for (const batch of eligibleBatches) {

        if (
            !Number.isSafeInteger(batch.quantity) ||
            batch.quantity <= 0
        ) {
            throw new ValidationError({
                inventory: "Invalid inventory batch quantity found."
            });
        }

        totalEligibleStock += batch.quantity;

        if (!Number.isSafeInteger(totalEligibleStock)) {
            throw new ValidationError({
                inventory: "Eligible stock quantity exceeds the safe limit."
            });
        }
    }

    // 12. Return eligible inventory
    return {
        variantId: variant._id,
        expectedDeliveryDate: deliveryDate,
        minimumExpiryDate,
        totalEligibleStock,
        eligibleBatches
    };
};




const allocateStockByFEFO = (eligibleBatches, requestedQuantity) => {

    // 1. Validate eligible batches
    if (!Array.isArray(eligibleBatches) || eligibleBatches.length === 0) {
        throw new ValidationError({
            inventory: "No eligible inventory batches available."
        });
    }

    // 2. Validate requested quantity
    if (
        !Number.isSafeInteger(requestedQuantity) ||
        requestedQuantity <= 0
    ) {
        throw new ValidationError({
            quantity: "Requested quantity must be a positive whole number."
        });
    }

    // 3. Validate individual batches
    const batchIds = new Set();

    for (const batch of eligibleBatches) {

        if (
            !batch ||
            typeof batch !== "object" ||
            !batch._id ||
            !Number.isSafeInteger(batch.quantity) ||
            batch.quantity <= 0 ||
            !batch.expiryDate ||
            Number.isNaN(new Date(batch.expiryDate).getTime())
        ) {
            throw new ValidationError({
                inventory: "Invalid inventory batch data."
            });
        }

        // Prevent duplicate batch entries
        const batchId = batch._id.toString();

        if (batchIds.has(batchId)) {
            throw new ValidationError({
                inventory: "Duplicate inventory batches found."
            });
        }

        batchIds.add(batchId);
    }

    // 4. Sort batches by earliest expiry date
    const sortedBatches = [...eligibleBatches].sort((a, b) => {

        const dateA = new Date(a.expiryDate);
        const dateB = new Date(b.expiryDate);

        if (dateA < dateB) return -1;
        if (dateA > dateB) return 1;

        // Use ID as tie-breaker
        return a._id.toString().localeCompare(b._id.toString());
    });

    // 5. Calculate total available stock
    const totalAvailableStock = sortedBatches.reduce(
        (total, batch) => total + batch.quantity,
        0
    );

    if (!Number.isSafeInteger(totalAvailableStock)) {
        throw new ValidationError({
            inventory: "Available stock exceeds the safe quantity limit."
        });
    }

    // 6. Check sufficient stock
    if (totalAvailableStock < requestedQuantity) {
        throw new ValidationError({
            quantity: `Insufficient stock. Available quantity: ${totalAvailableStock}.`
        });
    }

    // 7. Allocate stock using FEFO
    let remainingQuantity = requestedQuantity;

    const allocations = [];

    for (const batch of sortedBatches) {

        if (remainingQuantity === 0) {
            break;
        }

        const allocatedQuantity = Math.min(
            batch.quantity,
            remainingQuantity
        );

        allocations.push({
            batchId: batch._id,
            batchNumber: batch.batchNumber,
            allocatedQuantity,
            expiryDate: batch.expiryDate.toISOString().split("T")[0]
        });

        remainingQuantity -= allocatedQuantity;
    }

    // 8. Return allocation result
    return {
        requestedQuantity,
        totalAllocatedQuantity: requestedQuantity,
        allocations
    };
};




const updateInventoryBatchService = async (batchId, updateData) => {

    // 1. Validate batch ID
    batchId = validateObjectId(
        batchId,
        "batchId",
        "inventory batch ID"
    );

    // 2. Validate request body
    if (
        !updateData ||
        typeof updateData !== "object" ||
        Array.isArray(updateData)
    ) {
        throw new ValidationError({
            inventoryBatch: "Invalid update data."
        });
    }

    // 3. Validate allowed fields
    validateAllowedFields(updateData, [
        "batchNumber",
        "quantity"
    ]);

    // 4. Prevent empty updates
    if (Object.keys(updateData).length === 0) {
        throw new ValidationError({
            inventoryBatch: "Please provide at least one field to update."
        });
    }

    // 5. Find existing batch
    const batch = await InventoryBatch.findById(batchId);

    if (!batch) {
        throw new ValidationError({
            inventoryBatch: "Inventory batch not found."
        });
    }

    // 6. Prevent updating inactive batches
    if (!batch.isActive) {
        throw new ValidationError({
            inventoryBatch: "Cannot update an inactive inventory batch."
        });
    }

    let hasChanges = false;

    // 7. Validate and update batch number
    if (
        Object.prototype.hasOwnProperty.call(updateData, "batchNumber")
    ) {

        const { batchNumber } = updateData;

        if (typeof batchNumber !== "string") {
            throw new ValidationError({
                batchNumber: "Batch number must be a string."
            });
        }

        if (/[\u0000-\u001F\u007F]/.test(batchNumber)) {
            throw new ValidationError({
                batchNumber: "Batch number contains invalid characters."
            });
        }

        const normalizedBatchNumber = batchNumber
            .trim()
            .replace(/\s+/g, " ");

        if (!normalizedBatchNumber) {
            throw new ValidationError({
                batchNumber: "Batch number is required."
            });
        }

        if (normalizedBatchNumber.length > 50) {
            throw new ValidationError({
                batchNumber: "Batch number cannot exceed 50 characters."
            });
        }

        // Compare normalized values to avoid unnecessary updates
        const currentBatchNumber = batch.batchNumber
            .trim()
            .replace(/\s+/g, " ")
            .toLowerCase();

        if (
            normalizedBatchNumber.toLowerCase() !== currentBatchNumber
        ) {
            batch.batchNumber = normalizedBatchNumber;
            hasChanges = true;
        }
    }

    // 8. Validate and update quantity
    if (
        Object.prototype.hasOwnProperty.call(updateData, "quantity")
    ) {

        const { quantity } = updateData;

        if (
            !Number.isSafeInteger(quantity) ||
            quantity < 0 ||
            quantity > 1000000
        ) {
            throw new ValidationError({
                quantity: "Quantity must be a whole number between 0 and 1000000."
            });
        }

        if (quantity !== batch.quantity) {
            batch.quantity = quantity;
            hasChanges = true;
        }
    }

    // 9. Avoid unnecessary database writes
    if (!hasChanges) {
        return batch;
    }

    // 10. Save changes
    try {

        await batch.save();

        return batch;

    } catch (error) {

        if (error.code === 11000) {
            throw new ValidationError({
                batchNumber: "This batch number already exists for this product variant."
            });
        }

        if (error.name === "VersionError") {
            throw new Error(
                "This inventory batch was updated by someone else. Please refresh and try again."
            );
        }

        throw error;
    }
};




const deactivateInventoryBatchService = async (batchId) => {

    // 1. Validate batch ID
    batchId = validateObjectId(
        batchId,
        "batchId",
        "inventory batch ID"
    );

    // 2. Find inventory batch
    const batch = await InventoryBatch.findById(batchId);

    if (!batch) {
        throw new ValidationError({
            inventoryBatch: "Inventory batch not found."
        });
    }

    // 3. Check current status
    if (!batch.isActive) {
        throw new ValidationError({
            inventoryBatch: "Inventory batch is already inactive."
        });
    }

    // 4. Validate existing quantity
    if (
        !Number.isSafeInteger(batch.quantity) ||
        batch.quantity < 0 ||
        batch.quantity > 1000000
    ) {
        throw new ValidationError({
            quantity: "Invalid inventory batch quantity."
        });
    }

    // 5. Prevent deactivation while stock remains
    if (batch.quantity > 0) {
        throw new ValidationError({
            quantity: "Cannot deactivate a batch while stock remains. Set its quantity to zero first."
        });
    }

    // 6. Deactivate batch
    batch.isActive = false;

    // 7. Save changes
    try {

        await batch.save();

        return batch;

    } catch (error) {

        if (error.name === "VersionError") {
            throw new Error(
                "This inventory batch was updated by someone else. Please refresh and try again."
            );
        }

        throw error;
    }
};
    





const restoreInventoryBatchService = async (batchId) => {

    // 1. Validate batch ID
    batchId = validateObjectId(
        batchId,
        "batchId",
        "inventory batch ID"
    );

    // 2. Find inventory batch
    const batch = await InventoryBatch.findById(batchId);

    if (!batch) {
        throw new ValidationError({
            inventoryBatch: "Inventory batch not found."
        });
    }

    // 3. Check current status
    if (batch.isActive) {
        throw new ValidationError({
            inventoryBatch: "Inventory batch is already active."
        });
    }

    // 4. Check whether parent variant is active
    const variant = await ProductVariant.findOne({
        _id: batch.variantId,
        isActive: true
    }).select("_id productId");

    if (!variant) {
        throw new ValidationError({
            variantId: "Cannot restore inventory for an inactive variant."
        });
    }

    // 5. Check whether parent product is active
    const product = await Product.findOne({
        _id: variant.productId,
        isActive: true
    }).select("_id categoryId");

    if (!product) {
        throw new ValidationError({
            inventoryBatch: "Cannot restore inventory for an inactive product."
        });
    }

    // 6. Check whether parent category is active
    const category = await Category.findOne({
        _id: product.categoryId,
        isActive: true
    }).select("_id");

    if (!category) {
        throw new ValidationError({
            inventoryBatch: "Cannot restore inventory for an inactive category."
        });
    }

    // 7. Validate batch expiry date
    if (
        !batch.expiryDate ||
        Number.isNaN(new Date(batch.expiryDate).getTime())
    ) {
        throw new ValidationError({
            expiryDate: "Invalid inventory batch expiry date."
        });
    }

    // 8. Get today's date at UTC midnight
    const now = new Date();

    const todayDate = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate()
    ));

    // 9. Prevent restoring expired batches
    if (batch.expiryDate <= todayDate) {
        throw new ValidationError({
            expiryDate: "Cannot restore an expired inventory batch."
        });
    }

    // 10. Validate existing quantity
    if (
        !Number.isSafeInteger(batch.quantity) ||
        batch.quantity < 0 ||
        batch.quantity > 1000000
    ) {
        throw new ValidationError({
            quantity: "Invalid inventory batch quantity."
        });
    }

    // 11. Restore batch
    batch.isActive = true;

    try {
        await batch.save();
        return batch;

    } catch (error) {

        if (error.name === "VersionError") {
            throw new Error(
                "This inventory batch was updated by someone else. Please refresh and try again."
            );
        }

        throw error;
    }
};





const getAvailableStockForVariantsService = async(variantIds) => {
    
    if(!Array.isArray(variantIds)) {
        throw new ValidationError({variantIds :" Variant IDs must be provided as an array"});
        
    }
    
    
    if(variantIds.length  === 0) {
        return [];
    }
    
    if(variantIds.length > 100) {
        throw new ValidationError({variantIds :"Cannot check stock for more than 100 variants"});
    }
    
    const validatedVariantIds = variantIds.map((variantId) => {
        const validId = validateObjectId(variantId, "variantIds" , "product variant ID")
        
        return new mongoose.Types.ObjectId(validId);
        
    });
    
    const uniqueVariantIds = [...new Map (validatedVariantIds.map((id) => [id.toString(),id])).values()];
    
    
    const today = new Date();
    
    const todayDate = new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(), today.getUTCDate()));
    
    
    const stockData = await InventoryBatch.aggregate([
        {
            $match: {
                variantId: { $in: uniqueVariantIds },
                isActive: true,
                quantity: { $gt: 0 },
                expiryDate: { $gt: todayDate }
            }
        },
        {
            $group: {
                _id: "$variantId",
                availableStock: { $sum: "$quantity" }
            }
        }
    ]);
    
for (const item of stockData) {
    if (
        !Number.isSafeInteger(item.availableStock) ||
        item.availableStock < 0
    ) {
        throw new ValidationError({
            inventory: "Invalid available stock total found."
        });
    }
}

return stockData;

}






const getInventoryDashboardService = async () => {

    // 1. Get today's date at UTC midnight
    const now = new Date();

    const today = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate()
    ));

    // 2. Calculate expiring-soon date (30 days)
    const expiringSoonDate = new Date(today);

    expiringSoonDate.setUTCDate(
        expiringSoonDate.getUTCDate() + EXPIRING_SOON_DAYS
    );

    // 3. Fetch active categories
    const categories = await Category.find({
        isActive: true
    })
        .select("_id")
        .lean();

    const categoryIds = categories.map(category => category._id);

    // 4. Fetch active products belonging to active categories
    const products = await Product.find({
        isActive: true,
        categoryId: { $in: categoryIds }
    })
        .select("_id name")
        .lean();

    const productIds = products.map(product => product._id);

    // 5. Fetch active variants of eligible products
    const variants = await ProductVariant.find({
        productId: { $in: productIds },
        isActive: true
    })
        .select("_id productId variantName price")
        .lean();

    const variantIds = variants.map(variant => variant._id);

    // 6. Fetch eligible inventory batches
    const batches = await InventoryBatch.find({
        variantId: { $in: variantIds },
        isActive: true,
        quantity: { $gt: 0 },

        // Batches expiring today are not available
        expiryDate: { $gt: today }
    })
        .select("variantId quantity expiryDate")
        .lean();

    // 7. Create product lookup map
    const productsMap = new Map(
        products.map(product => [
            String(product._id),
            product
        ])
    );

    // 8. Create stock lookup map
    const stockMap = new Map();

    // 9. Calculate stock for each variant
    for (const batch of batches) {

        // Validate individual batch quantity
        if (
            !Number.isSafeInteger(batch.quantity) ||
            batch.quantity <= 0
        ) {
            throw new ValidationError({
                inventory: "Invalid inventory batch quantity found."
            });
        }

        // Validate expiry date
        if (
            !batch.expiryDate ||
            Number.isNaN(new Date(batch.expiryDate).getTime())
        ) {
            throw new ValidationError({
                inventory: "Invalid inventory batch expiry date found."
            });
        }

        const variantId = String(batch.variantId);

        // Create stock entry if it doesn't exist
        if (!stockMap.has(variantId)) {
            stockMap.set(variantId, {
                availableStock: 0,
                expiringSoonBatches: 0,
                expiringSoonStock: 0
            });
        }

        const stock = stockMap.get(variantId);

        // Calculate total available stock
        const updatedAvailableStock =
            stock.availableStock + batch.quantity;

        if (!Number.isSafeInteger(updatedAvailableStock)) {
            throw new ValidationError({
                inventory: "Variant stock exceeds the safe quantity limit."
            });
        }

        stock.availableStock = updatedAvailableStock;

        // Calculate stock expiring within the next 30 days
        if (batch.expiryDate <= expiringSoonDate) {

            const updatedExpiringSoonStock =
                stock.expiringSoonStock + batch.quantity;

            if (!Number.isSafeInteger(updatedExpiringSoonStock)) {
                throw new ValidationError({
                    inventory: "Expiring stock exceeds the safe quantity limit."
                });
            }

            stock.expiringSoonStock = updatedExpiringSoonStock;
            stock.expiringSoonBatches++;
        }
    }

    // 10. Prepare variant list
    const variantList = [];

    for (const variant of variants) {

        const product = productsMap.get(
            String(variant.productId)
        );

        if (!product) {
            continue;
        }

        const stock = stockMap.get(String(variant._id));

        const availableStock = stock?.availableStock || 0;
        const expiringSoonBatches = stock?.expiringSoonBatches || 0;
        const expiringSoonStock = stock?.expiringSoonStock || 0;

        // Determine stock status
        let stockStatus = "in-stock";

        if (availableStock === 0) {
            stockStatus = "out-of-stock";
        } else if (availableStock <= LOW_STOCK_THRESHOLD) {
            stockStatus = "low-stock";
        }

        variantList.push({
            variantId: variant._id,
            productId: product._id,
            productName: product.name,
            variantName: variant.variantName,
            price: variant.price,
            availableStock,
            expiringSoonBatches,
            expiringSoonStock,
            stockStatus
        });
    }

    // 11. Calculate dashboard summary
    const summary = {
        totalAvailableStock: 0,
        totalVariants: variantList.length,
        lowStockVariants: 0,
        outOfStockVariants: 0,
        expiringSoonBatches: 0
    };

    for (const variant of variantList) {

        // Calculate total available stock
        const updatedTotalStock =
            summary.totalAvailableStock + variant.availableStock;

        if (!Number.isSafeInteger(updatedTotalStock)) {
            throw new ValidationError({
                inventory: "Total available stock exceeds the safe quantity limit."
            });
        }

        summary.totalAvailableStock = updatedTotalStock;

        // Calculate expiring batches
        summary.expiringSoonBatches += variant.expiringSoonBatches;

        if (!Number.isSafeInteger(summary.expiringSoonBatches)) {
            throw new ValidationError({
                inventory: "Expiring batch count exceeds the safe limit."
            });
        }

        // Count stock statuses
        if (variant.stockStatus === "out-of-stock") {
            summary.outOfStockVariants++;
        } else if (variant.stockStatus === "low-stock") {
            summary.lowStockVariants++;
        }
    }

    // 12. Return dashboard data
    return {
        summary,
        variants: variantList
    };
};





module.exports = { 
    createInventoryBatchService,
    getInventoryBatchesService,
    getEligibleStockService,
    allocateStockByFEFO,
    updateInventoryBatchService,
    deactivateInventoryBatchService,
    restoreInventoryBatchService,
    getInventoryDashboardService,
    getAvailableStockForVariantsService
};