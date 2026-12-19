
const mongoose = require("mongoose");

const Product = require("../models/productModel");
const Category = require("../models/categoryModel");
const ProductVariant = require("../models/productVariantModel");
const InventoryBatch = require("../models/inventoryBatchModel");
const ValidationError = require("../utils/validationError");


const {getProductListingOffersService, calculateListingVariantOffersService} = require("./offerCalculationService");






const validateTextField = (value, field, label, min, max) => {
    if (typeof value !== "string" || !value.trim()) {
        throw new ValidationError({
            [field]: `${label} is required.`
        });
    }

    const cleanedValue = value.trim();

    if (cleanedValue.length < min) {
        throw new ValidationError({
            [field]: `${label} must contain at least ${min} characters.`
        });
    }

    if (cleanedValue.length > max) {
        throw new ValidationError({
            [field]: `${label} cannot exceed ${max} characters.`
        });
    }

    // Allow normal line breaks and tabs in textareas.
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(cleanedValue)) {
        throw new ValidationError({
            [field]: `${label} contains invalid characters.`
        });
    }

    return cleanedValue;
};


const validateShelfLife = (value) => {
    const field = "shelfLife";

    if (typeof value !== "string" || !value.trim()) {
        throw new ValidationError({
            [field]: "Shelf life is required."
        });
    }


    const cleanedValue = value.trim().replace(/\s+/g, " ");

    const match = cleanedValue.match(/^([1-9]\d{0,3})\s+(days?|weeks?|months?)$/i);

    if (!match) {
        throw new ValidationError({
            [field]: "Enter shelf life like 30 days, 2 weeks or 6 months."
        });
    }

    const amount = Number(match[1]);
    const unit = match[2].toLowerCase();

    const normalizedUnit = unit.startsWith("day")
        ? "days"
        : unit.startsWith("week")
            ? "weeks"
            : "months";

    return `${amount} ${normalizedUnit}`;
};



const isValidCloudinaryImage = (image) => {
    return ( image !== null  && typeof image === "object" && !Array.isArray(image) && 
   typeof image.url === "string" &&  /^https:\/\/res\.cloudinary\.com\/.+/.test(image.url.trim()) && 
   typeof image.publicId === "string" && image.publicId.trim().length > 0 );
}



const getImageIdentifier = (image) => {
    if (isValidCloudinaryImage(image)) {
        return `cloudinary:${image.publicId.trim()}`;
    }

    return null;
};



// validating an array of product images


const validateProductImages =(images,field ="images") => {
    if(!Array.isArray(images)) {
        
       
            
            throw new ValidationError({[field]: "Product must be an array"});
        }
        
        if (images.length < 3 || images.length > 6) {
        throw new ValidationError({
            [field]: "Product must have between 3 and 6 images."
        });
    }

    const identifiers = images.map(getImageIdentifier);
    
    if(identifiers.some(identifier => identifier === null)) {
        throw new ValidationError({[field]:"One or more product images are invalid"})
    }
    
    
    if( new Set(identifiers).size !== identifiers.length) {
        throw new ValidationError({[field]: "Duplicate product images are not allowed"});
    }
    
    
    return true ;
    
    
    
        
    }

















// Reject unexpected properties from API requests
const validateAllowedFields = (data, allowedFields) => {
    const unexpectedFields = Object.keys(data).filter(
        field => !allowedFields.includes(field)
    );

    if (unexpectedFields.length > 0) {
        throw new ValidationError({
            product: `Unexpected field(s): ${unexpectedFields.join(", ")}.`
        });
    }
};

// CREATE PRODUCT

const createProductService = async (productData) => {
    if (
        !productData ||
        typeof productData !== "object" ||
        Array.isArray(productData)
    ) {
        throw new ValidationError({
            product: "Invalid product data."
        });
    }
    
    
    
    // Allow only expected product fields
validateAllowedFields(productData, [
    "categoryId",
    "name",
    "description",
    "ingredients",
    "preparationMethod",
    "storageInstructions",
    "shelfLife",
    "images"
]);

    const {
        categoryId,
        name,
        description,
        ingredients,
        preparationMethod,
        storageInstructions,
        shelfLife,
        images
    } = productData;

    // 1. Validate category ID
    if (
        typeof categoryId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(categoryId)
    ) {
        throw new ValidationError({
            categoryId: "Please select a valid category."
        });
    }

    // 2. Validate product name
    const cleanedName = validateTextField(
        name,
        "productName",
        "Product name",
        2,
        100
    );

    if (
        !/^[A-Za-z0-9][A-Za-z0-9\s&'().-]*$/.test(cleanedName) ||
        !/[A-Za-z]/.test(cleanedName)
    ) {
        throw new ValidationError({
            productName: "Product name contains invalid characters."
        });
    }

    const normalizedName = cleanedName.replace(/\s+/g, " ");
    const nameNormalized = normalizedName.toLowerCase();

    // 3. Validate description
    const cleanedDescription = validateTextField(
        description,
        "description",
        "Description",
        10,
        2000
    );

    // 4. Validate ingredients
    const cleanedIngredients = validateTextField(
        ingredients,
        "ingredients",
        "Ingredients",
        2,
        2000
    );

    // 5. Validate preparation method
    const cleanedPreparationMethod = validateTextField(
        preparationMethod,
        "preparationMethod",
        "Preparation method",
        10,
        3000
    );

    // 6. Validate storage instructions
    const cleanedStorageInstructions = validateTextField(
        storageInstructions,
        "storageInstructions",
        "Storage instructions",
        2,
        1000
    );

    // 7. Validate shelf life
    const cleanedShelfLife = validateShelfLife(shelfLife);

   
    // 8. Validate product images
    validateProductImages(images);

   
// Prepare clean Cloudinary image data
const cleanedImages = images.map(image => {
    return {
        url: image.url.trim(),
        publicId: image.publicId.trim()
    };
});



    // 9. Check whether category exists
    const category = await Category.findById(categoryId);

    if (!category) {
        throw new ValidationError({
            categoryId: "Selected category does not exist."
        });
    }

    // 10. Check whether category is active
    if (!category.isActive) {
        throw new ValidationError({
            categoryId: "Please select an active category."
        });
    }

    // 11. Check duplicate product name
    const existingProduct = await Product.findOne({
        nameNormalized
    });

    if (existingProduct) {
        throw new ValidationError({
            productName: existingProduct.isActive
                ? "A product with this name already exists."
                : "This product already exists but is inactive. Restore it instead."
        });
    }

    // 12. Generate product slug
    const slug = normalizedName
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

    if (!slug) {
        throw new ValidationError({
            productName: "Unable to generate a valid product URL."
        });
    }

    // 13. Create product
    try {
        const product = await Product.create({
            categoryId,
            name: normalizedName,
            nameNormalized,
            slug,
            description: cleanedDescription,
            ingredients: cleanedIngredients,
            preparationMethod: cleanedPreparationMethod,
            storageInstructions: cleanedStorageInstructions,
            shelfLife: cleanedShelfLife,
            images: cleanedImages
        });

        return product;

    } catch (error) {
        // Handle duplicate database indexes
        if (error.code === 11000) {
            if (error.keyPattern?.nameNormalized) {
                throw new ValidationError({
                    productName: "A product with this name already exists."
                });
            }

            if (error.keyPattern?.slug) {
                throw new ValidationError({
                    productName: "A product with this URL already exists."
                });
            }
        }

        throw error;
    }
};


// GET PRODUCTS WITH FILTERING AND PAGINATION


const getProductService = async (filters = {}) => {  if ( !filters || typeof filters !== "object" ||  Array.isArray(filters)) {
        throw new Error("Invalid product filters.");
    }

    let {
        page = 1,
        limit = 10,
        search = "",
        categoryId = "",
        status = "all",
        sortBy = "newest",
        minPrice,
        maxPrice
    } = filters;
    
    
    
    
    // PAGE VALIDATION
    if (typeof page !== "number" && typeof page !== "string") {
        throw new Error("Invalid page number");
    }

    if (typeof page === "string") {
        page = page.trim();

        if (!page) {
            throw new Error("Page number cannot be empty");
        }

        if (!/^\d+$/.test(page)) {
            throw new Error("Page number must be a positive whole number.");
        }
    }

    page = Number(page);

    if (!Number.isSafeInteger(page) || page < 1) {
        throw new Error("Page number must be a positive whole number");
    }

    // LIMIT VALIDATION
    if (typeof limit !== "number" && typeof limit !== "string") {
        throw new Error("Invalid products per page");
    }

    if (typeof limit === "string") {
        limit = limit.trim();

        if (!limit) {
            throw new Error("Products per page cannot be empty");
        }

        if (!/^\d+$/.test(limit)) {
            throw new Error("Products per page must be a whole number");
        }
    }

    limit = Number(limit);

    if (!Number.isSafeInteger(limit)) {
        throw new Error("Products per page must be a valid whole number");
    }

    if (limit < 1) {
        throw new Error("Products per page must be at least 1.");
    }

    if (limit > 100) {
        throw new Error("Products per page cannot exceed 100.");
    }

    // SEARCH VALIDATION
    if (typeof search !== "string") {
        throw new Error("Invalid search value.");
    }

    search = search.trim();

    if (search.length > 100) {
        throw new Error("Search cannot exceed 100 characters.");
    }

    if (/[\u0000-\u001F\u007F]/.test(search)) {
        throw new Error("Search contains invalid characters.");
    }

    // CATEGORY VALIDATION
    if (typeof categoryId !== "string") {
        throw new Error("Invalid category ID.");
    }

    categoryId = categoryId.trim();

    if (categoryId) {
        if (!mongoose.Types.ObjectId.isValid(categoryId)) {
            throw new Error("Invalid category ID.");
        }

        const category = await Category.findById(categoryId)
            .select("_id")
            .lean();

        if (!category) {
            throw new Error("Category not found.");
        }
    }

    // STATUS VALIDATION
    if (typeof status !== "string") {
        throw new Error("Invalid product status.");
    }

    status = status.trim().toLowerCase();

    const allowedStatuses = ["all", "active", "inactive"];

    if (!allowedStatuses.includes(status)) {
        throw new Error("Invalid product status.");
    }
    
    
    // SORTING VALIDATION
    
    
if (typeof sortBy !== "string") {
    throw new Error("Invalid sorting option.");
}

sortBy = sortBy.trim();

const allowedSortOptions = [
    "newest",
    "priceLowToHigh",
    "priceHighToLow",
    "nameAZ",
    "nameZA"
];
    
 if (!allowedSortOptions.includes(sortBy)) {
    throw new Error("Invalid sorting option.");
}



const validatePriceFilter = (value, field) => {
    
    if(value === undefined || value === null || value === "") {
        return undefined;
    }
    
    if( (typeof value !== "number" && typeof value !== "string") || (typeof value === "string" && !/^\d+(\.\d{1,2})?$/.test(value.trim()))) {
        throw new Error(`Invalid ${field}.`);
    }
    
    const price = Number(value);
    
    
    if (!Number.isFinite(price) || price < 0) {
        throw new Error(`${field} must be a valid non-negative number.`);
    }
    
    return price;
    
    
}


minPrice = validatePriceFilter (minPrice ,"minimum price");
maxPrice = validatePriceFilter(maxPrice,"maximum price");


if(minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw new Error("Minimum price cannot exceed maximum price");
}








    
    
    
    
    
    
    
    
    

    // BUILD QUERY
    const query = {};

    if (search) {
        const escapedSearch = search
            .toLowerCase()
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        query.nameNormalized = {
            $regex: escapedSearch,
            $options: "i"
        };
    }

    if (categoryId) {
        query.categoryId = categoryId;
    }

    if (status === "active") {
        query.isActive = true;
    } else if (status === "inactive") {
        query.isActive = false;
    }
    
    
    
// Minimum price filter
if (minPrice !== undefined) {
    query.maxPrice = { $gte: minPrice };
}

// Maximum price filter
if (maxPrice !== undefined) {
    query.minPrice = { $lte: maxPrice };
}
    
    

// SORTING OPTIONS

let sortOptions = { createdAt: -1, _id: -1 };

if (sortBy === "priceLowToHigh") {
    sortOptions = { minPrice: 1, _id: 1 };
} 
else if (sortBy === "priceHighToLow") {
    sortOptions = { minPrice: -1, _id: -1 };
} 
else if (sortBy === "nameAZ") {
    sortOptions = { nameNormalized: 1, _id: 1 };
} 
else if (sortBy === "nameZA") {
    sortOptions = { nameNormalized: -1, _id: -1 };
}
    
    
    
    
    

    // COUNT PRODUCTS
    const totalProducts = await Product.countDocuments(query);

    if (totalProducts === 0) {
        return {
            products: [],
            pagination: {
                currentPage: page,
                productsPerPage: limit,
                totalProducts: 0,
                totalPages: 0,
                hasNextPage: false,
                hasPreviousPage: false
            }
        };
    }

    const totalPages = Math.ceil(totalProducts / limit);

 if (
    (totalPages === 0 && page > 1) ||
    (totalPages > 0 && page > totalPages)
) {
    throw new Error("Requested page does not exist.");
}

    const skip = (page - 1) * limit;

    if (!Number.isSafeInteger(skip)) {
        throw new Error("Invalid pagination value");
    }

    // FETCH PRODUCTS
    const products = await Product.find(query)
        .select(
            "categoryId name slug description images isActive averageRating reviewCount minPrice maxPrice createdAt updatedAt"
        )
        .populate("categoryId", "name image isActive")
       .sort(sortOptions)
        .skip(skip)
        .limit(limit)
        .lean();

    // RETURN PRODUCTS AND PAGINATION
    return {
        products,
        pagination: {
            currentPage: page,
            productsPerPage: limit,
            totalProducts,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1
        }
    };
};



// PUBLIC PRODUCT LISTING SERVICE
// Uses normal Mongoose queries (no aggregation).


const getPublicProductsService = async (filters = {}) => {

    // 1. VALIDATE FILTERS
    if (
        !filters ||
        typeof filters !== "object" ||
        Array.isArray(filters)
    ) {
        throw new Error("Invalid product filters.");
    }

    let {
        page = 1,
        search = "",
        categoryId = "",
        sortBy = "newest",
        minPrice,
        maxPrice
    } = filters;

    const PRODUCTS_PER_PAGE = 12;

    // 2. VALIDATE PAGE
    if (
        (typeof page !== "number" && typeof page !== "string") ||
        (typeof page === "string" && !/^\d+$/.test(page.trim()))
    ) {
        throw new Error("Invalid page number.");
    }

    page = Number(page);

    if (!Number.isSafeInteger(page) || page < 1) {
        throw new Error("Page number must be a positive whole number.");
    }

    // 3. VALIDATE SEARCH
    if (typeof search !== "string") {
        throw new Error("Invalid search value.");
    }

    search = search.trim();

    if (
        search.length > 100 ||
        /[\u0000-\u001F\u007F]/.test(search)
    ) {
        throw new Error("Invalid search value.");
    }

    // 4. VALIDATE CATEGORY ID
    if (typeof categoryId !== "string") {
        throw new Error("Invalid category ID.");
    }

    categoryId = categoryId.trim().toLowerCase();

    if (
        categoryId &&
        !/^[a-f0-9]{24}$/.test(categoryId)
    ) {
        throw new Error("Invalid category ID.");
    }

    // 5. VALIDATE SORTING
    const allowedSortOptions = [
        "newest",
        "priceLowToHigh",
        "priceHighToLow",
        "nameAZ",
        "nameZA"
    ];

    if (
        typeof sortBy !== "string" ||
        !allowedSortOptions.includes(sortBy.trim())
    ) {
        throw new Error("Invalid sorting option.");
    }

    sortBy = sortBy.trim();

    // 6. VALIDATE PRICE FILTERS
    const validatePrice = (value, field) => {

        if (
            value === undefined ||
            value === null ||
            value === ""
        ) {
            return undefined;
        }

        if (
            (typeof value !== "number" && typeof value !== "string") ||
            (
                typeof value === "string" &&
                !/^\d+(\.\d{1,2})?$/.test(value.trim())
            )
        ) {
            throw new Error(`Invalid ${field}.`);
        }

        const price = Number(value);

        if (!Number.isFinite(price) || price < 0) {
            throw new Error(
                `${field} must be a valid non-negative number.`
            );
        }

        return price;
    };

    minPrice = validatePrice(minPrice, "minimum price");
    maxPrice = validatePrice(maxPrice, "maximum price");

    if (
        minPrice !== undefined &&
        maxPrice !== undefined &&
        minPrice > maxPrice
    ) {
        throw new Error(
            "Minimum price cannot exceed maximum price."
        );
    }

    // 7. GET THE BEGINNING OF TODAY'S UTC DATE
    // Batches expiring today are not considered sellable.

    const now = new Date();

    const todayDate = new Date(
        Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth(),
            now.getUTCDate()
        )
    );

    // 8. FETCH ACTIVE CATEGORIES
    const categories = await Category.find({
        isActive: true
    })
        .select("_id name")
        .lean();

    // Validate requested category
    if (categoryId) {

        const selectedCategoryIsActive = categories.some(
            category =>
                String(category._id).toLowerCase() === categoryId
        );

        if (!selectedCategoryIsActive) {
            throw new Error("Category not found or inactive.");
        }
    }

    const categoryIds = categories.map(
        category => category._id
    );

    // 9. BUILD PRODUCT QUERY
    const productQuery = {
        isActive: true,
        categoryId: categoryId
            ? new mongoose.Types.ObjectId(categoryId)
            : { $in: categoryIds }
    };

    if (search) {

        const escapedSearch = search.replace(
            /[.*+?^${}()|[\]\\]/g,
            "\\$&"
        );

        productQuery.nameNormalized = {
            $regex: escapedSearch,
            $options: "i"
        };
    }

    // 10. FETCH ACTIVE PRODUCTS
    const products = await Product.find(productQuery)
        .select(
            "name nameNormalized slug description images averageRating reviewCount createdAt categoryId"
        )
        .lean();

    // Handle no products
    if (products.length === 0) {

        if (page > 1) {
            throw new Error("Requested page does not exist.");
        }

        return {
            products: [],
            pagination: {
                currentPage: page,
                productsPerPage: PRODUCTS_PER_PAGE,
                totalProducts: 0,
                totalPages: 0,
                hasNextPage: false,
                hasPreviousPage: false
            }
        };
    }

    // 11. FETCH ACTIVE VARIANTS
    const productIds = products.map(
        product => product._id
    );

    const variants = await ProductVariant.find({
        productId: { $in: productIds },
        isActive: true
    })
        .select("_id productId variantName price minimumSellingPrice")
        .lean();

    // 12. FETCH ELIGIBLE INVENTORY BATCHES
    const variantIds = variants.map(
        variant => variant._id
    );

    const batches = variantIds.length
        ? await InventoryBatch.find({
            variantId: { $in: variantIds },
            isActive: true,
            quantity: { $gt: 0 },
            expiryDate: { $gt: todayDate }
        })
            .select("variantId quantity")
            .lean()
        : [];

    // 13. GROUP VARIANTS BY PRODUCT AND STOCK BY VARIANT
    const variantsByProduct = new Map();
    const stockByVariant = new Map();

    for (const variant of variants) {

        const productKey = String(variant.productId);

        if (!variantsByProduct.has(productKey)) {
            variantsByProduct.set(productKey, []);
        }

        variantsByProduct.get(productKey).push(variant);
    }

    // Calculate stock for each variant
    for (const batch of batches) {

        const variantKey = String(batch.variantId);

        // Validate individual batch quantity
        if (
            !Number.isSafeInteger(batch.quantity) ||
            batch.quantity <= 0
        ) {
            throw new Error("Invalid inventory quantity.");
        }

        const currentStock = stockByVariant.get(variantKey) || 0;

        const updatedStock = currentStock + batch.quantity;

        // Validate total available stock
        if (!Number.isSafeInteger(updatedStock)) {
            throw new Error(
                "Available stock exceeds the safe quantity limit."
            );
        }

        stockByVariant.set(variantKey, updatedStock);
    }

    // 14. CREATE CATEGORY LOOKUP
    const categoryById = new Map(
        categories.map(category => [
            String(category._id),
            category
        ])
    );

    // 15. PREPARE PRODUCT LIST
    const productList = [];
    
    const availableVariantsByProduct = new Map();
    
    const availableVariantsForPricing = [];
    
    for (const product of products) {

        const category = categoryById.get(
            String(product.categoryId)
        );

        // Never return a product without an active category
        if (!category) {
            continue;
        }

        const productVariants =
            variantsByProduct.get(String(product._id)) || [];

        // Get variants having available stock
        const availableVariants = productVariants.filter(
            variant => {
                return (
                    stockByVariant.get(String(variant._id)) || 0
                ) > 0;
            }
        );
        
        const productKey =String(product._id);
        
        availableVariantsByProduct.set(productKey , availableVariants);
        
        availableVariantsForPricing.push(...availableVariants);
        

        const availablePrices = availableVariants.map(
            variant => variant.price
        );

        // Calculate minimum available variant price
        const minAvailablePrice = availablePrices.length
            ? availablePrices.reduce(
                (min, price) => Math.min(min, price)
            )
            : null;

        // Calculate maximum available variant price
        const maxAvailablePrice = availablePrices.length
            ? availablePrices.reduce(
                (max, price) => Math.max(max, price)
            )
            : null;

        const isInStock = availableVariants.length > 0;

        productList.push({

            _id: product._id,
            name: product.name,
            nameNormalized: product.nameNormalized,
            slug: product.slug,
            description: product.description,
            images: product.images,
            averageRating: product.averageRating,
            reviewCount: product.reviewCount,
            createdAt: product.createdAt,

            categoryId: {
                _id: category._id,
                name: category.name
            },

            minPrice: minAvailablePrice,
            maxPrice: maxAvailablePrice,
            startingPrice: minAvailablePrice,

            availableVariantCount: availableVariants.length,

            isInStock,

            stockStatus: isInStock
                ? "In Stock"
                : "Sold Out"
        });
    }
    
    
    //fetch offers for all in stock products
    
    const availableProducts = productList.filter(product => product.isInStock);
    
   const offersByProduct = await getProductListingOffersService(
    availableProducts
);

const calculatedVariants = calculateListingVariantOffersService(
    availableVariantsForPricing,
    offersByProduct
);
    

for (const product of productList) {
    if(!product.isInStock) {
        
        product.originalStartingPrice = null;
        product.startingPrice = null;
        product.discountAmount = 0;
        product.discountPercentage = 0;
        product.appliedOffer = null;
        
        continue;
        
    }
    
    const availableVariants = availableVariantsByProduct.get(product._id.toString()) || [];
    
  const variantsWithOffers = availableVariants.map(variant => {

    const calculatedVariant = calculatedVariants.get(
        variant._id.toString()
    );

    if (!calculatedVariant) {
        throw new Error("Unable to calculate product variant prices.");
    }

    return calculatedVariant;
});
    
    

    const cheapestVariant = variantsWithOffers.reduce((cheapest, current) => {
        return current.finalPricePaise < cheapest.finalPricePaise ? current : cheapest;
    });
    
          
      // Convert paise into whole rupees for product listing display
product.originalStartingPrice = Math.round(
    cheapestVariant.originalPricePaise / 100
);

product.startingPrice = Math.round(
    cheapestVariant.finalPricePaise / 100
);

product.discountAmount = Math.round(
    cheapestVariant.discountAmountPaise / 100
);

    product.discountPercentage =
        cheapestVariant.discountPercentage;

    product.appliedOffer =
        cheapestVariant.appliedOffer;
    
    
    
}


    // 16. APPLY PRICE FILTERS USING STARTING PRICE
    let filteredProducts = productList;

    if (
        minPrice !== undefined ||
        maxPrice !== undefined
    ) {

        filteredProducts = productList.filter(product => {

            // Exclude sold-out products from price filtering
            if (product.startingPrice === null) {
                return false;
            }

            if (
                minPrice !== undefined &&
                product.startingPrice < minPrice
            ) {
                return false;
            }

            if (
                maxPrice !== undefined &&
                product.startingPrice > maxPrice
            ) {
                return false;
            }

            return true;
        });
    }

    // 17. SORT PRODUCTS
    filteredProducts.sort((a, b) => {

        if (sortBy === "newest") {

            const dateA = new Date(a.createdAt).getTime();
            const dateB = new Date(b.createdAt).getTime();

            if (dateA !== dateB) {
                return dateB - dateA;
            }

            return b._id.toString().localeCompare(
                a._id.toString()
            );
        }

        // Keep in-stock products before sold-out products
        // during price sorting.
        if (
            sortBy === "priceLowToHigh" ||
            sortBy === "priceHighToLow"
        ) {

            if (a.isInStock !== b.isInStock) {
                return Number(b.isInStock) - Number(a.isInStock);
            }

            if (
                a.startingPrice === null &&
                b.startingPrice === null
            ) {
                return a._id.toString().localeCompare(
                    b._id.toString()
                );
            }

            if (a.startingPrice === null) return 1;
            if (b.startingPrice === null) return -1;

            const priceDifference =
                sortBy === "priceLowToHigh"
                    ? a.startingPrice - b.startingPrice
                    : b.startingPrice - a.startingPrice;

            if (priceDifference !== 0) {
                return priceDifference;
            }

            return a._id.toString().localeCompare(
                b._id.toString()
            );
        }

        if (
            sortBy === "nameAZ" ||
            sortBy === "nameZA"
        ) {

            const nameDifference =
                sortBy === "nameAZ"
                    ? a.nameNormalized.localeCompare(b.nameNormalized)
                    : b.nameNormalized.localeCompare(a.nameNormalized);

            if (nameDifference !== 0) {
                return nameDifference;
            }

            return a._id.toString().localeCompare(
                b._id.toString()
            );
        }

        return 0;
    });

    // 18. PAGINATION
    const totalProducts = filteredProducts.length;

    const totalPages = Math.ceil(
        totalProducts / PRODUCTS_PER_PAGE
    );

    // Handle empty results after applying filters
    if (totalProducts === 0) {
        return {
            products: [],
            pagination: {
                currentPage: page,
                productsPerPage: PRODUCTS_PER_PAGE,
                totalProducts: 0,
                totalPages: 0,
                hasNextPage: false,
                hasPreviousPage: false
            }
        };
    }

    // Validate requested page only when products exist
    if (page > totalPages) {
        throw new Error("Requested page does not exist.");
    }

    const startIndex = (page - 1) * PRODUCTS_PER_PAGE;

    const paginatedProducts = filteredProducts.slice(
        startIndex,
        startIndex + PRODUCTS_PER_PAGE
    );
    
    

return {
    products: paginatedProducts,

    pagination: {
        currentPage: page,
        productsPerPage: PRODUCTS_PER_PAGE,
        totalProducts,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1
    }
};

};


const getPublicProductByIdService = async (productId) => {

    if (
        typeof productId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(productId)
    ) {
        throw new Error("Invalid product ID.");
    }

    const product = await Product.findOne({
        _id: productId,
        isActive: true
    })
        .select(
            "categoryId name slug description ingredients preparationMethod storageInstructions shelfLife images isActive averageRating reviewCount minPrice maxPrice createdAt"
        )
        .populate({
            path: "categoryId",
            match: { isActive: true },
            select: "name image"
        })
        .lean();

    if (!product || !product.categoryId) {
        throw new Error("Product not found or unavailable.");
    }

    
    
    
    
    // Fetch active product-level and category-level offers.
const offersByProduct = await getProductListingOffersService([
    product
]);

const offers = offersByProduct.get(
    product._id.toString()
) || [];




    const variants = await ProductVariant.find({
        productId: product._id,
        isActive: true
    })
        .select("productId variantName price minimumSellingPrice")
        .sort({ price: 1, _id: 1 })
        .lean();

    if (variants.length === 0) {
        return {
            ...product,
            variants: [] , offers
        };
    }

const variantOfferMap = calculateListingVariantOffersService(variants,offersByProduct);


    const today = new Date();

    const todayDate = new Date(
        Date.UTC(
            today.getUTCFullYear(),
            today.getUTCMonth(),
            today.getUTCDate()
        )
    );

    const variantIds = variants.map(
        variant => variant._id
    );

    const inventoryBatches = await InventoryBatch.find({
        variantId: { $in: variantIds },
        isActive: true,
        quantity: { $gt: 0 },
        expiryDate: { $gt: todayDate }
    })
        .select("variantId quantity")
        .lean();



        const stockMap = new Map();

    inventoryBatches.forEach(batch => {

        const variantId = batch.variantId.toString();

        if (!Number.isSafeInteger(batch.quantity) || batch.quantity <= 0) {
            throw new Error("Invalid inventory quantity.");
        }

        const currentStock = stockMap.get(variantId) || 0;

        const updatedStock = currentStock + batch.quantity;

        if (!Number.isSafeInteger(updatedStock)) {
            throw new Error(
                "Available stock exceeds the safe quantity limit."
            );
        }

        stockMap.set(variantId, updatedStock);
    });

    const variantsWithStock = variants.map(variant => {

        const availableStock = stockMap.get(
            variant._id.toString()
        ) || 0;
        
        
        const offerPricing = variantOfferMap.get(variant._id.toString());
        
        if(!offerPricing) {
            throw new Error("Unable to calculate variant pricing.")
        }
        

        return {
            ...variant,
            
            
           // Exact prices in rupees
        originalPrice: offerPricing.originalPricePaise / 100,
        finalPrice: offerPricing.finalPricePaise / 100,
        discountAmount: offerPricing.discountAmountPaise / 100,
  
        
        
        
         // Rounded prices for customer-facing display
        displayOriginalPrice: Math.round(
            offerPricing.originalPricePaise / 100
        ),

        displayFinalPrice: Math.round(
            offerPricing.finalPricePaise / 100
        ),

        displayDiscountAmount: Math.round(
            offerPricing.discountAmountPaise / 100
        ),

        discountPercentage: offerPricing.discountPercentage,
        appliedOffer: offerPricing.appliedOffer,

            
            availableStock,
            stockStatus: availableStock > 0
                ? "In Stock"
                : "Out of Stock"
        };
    });

    return {
        ...product,
        variants: variantsWithStock , offers
    };
};




// GET PRODUCT BY ID
const getProductByIdService = async (productId) => {
    if (!productId) {
        throw new Error("Product ID is required");
    }

    if (typeof productId !== "string") {
        throw new Error("Invalid product ID.");
    }

    productId = productId.trim();

    if (!productId) {
        throw new Error("Product ID cannot be empty");
    }

    if (!mongoose.Types.ObjectId.isValid(productId)) {
        throw new Error("Invalid product ID");
    }

    const product = await Product.findById(productId)
        .select(
            "categoryId name slug description ingredients preparationMethod storageInstructions shelfLife images isActive averageRating reviewCount minPrice maxPrice createdAt updatedAt"
        )
        .populate("categoryId", "name image isActive")
        .lean();

    if (!product) {
        throw new Error("Product not found");
    }

    return product;
};





// CHECK PUBLIC PRODUCT AVAILABILITY
const checkPublicProductStatusService = async (productId) => {

    // 1. VALIDATE PRODUCT ID
    if (
        typeof productId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(productId)
    ) {
        throw new Error("Invalid product ID.");
    }

    // 2. CHECK WHETHER PRODUCT IS ACTIVE
    const product = await Product.findOne({
        _id: productId,
        isActive: true
    })
        .select("_id categoryId")
        .lean();

    if (!product) {
        return false;
    }

    // 3. CHECK WHETHER ITS CATEGORY IS ACTIVE
    const activeCategory = await Category.exists({
        _id: product.categoryId,
        isActive: true
    });

    return Boolean(activeCategory);
};

// updating product service

const updateProductService = async (productId, updateData) => {

    // 1. Validate update data
    if (
        !updateData ||
        typeof updateData !== "object" ||
        Array.isArray(updateData)
    ) {
        throw new ValidationError({
            product: "Invalid product update data."
        });
    }
    
    
    
    
    // Allow only expected product update fields
validateAllowedFields(updateData, [
    "categoryId",
    "name",
    "description",
    "ingredients",
    "preparationMethod",
    "storageInstructions",
    "shelfLife",
    "existingImages",
    "newImages"
]);

    if (
        typeof productId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(productId)
    ) {
        throw new ValidationError({
            productId: "Invalid product ID."
        });
    }

    const product = await Product.findById(productId);

    if (!product) {
        throw new ValidationError({
            productId: "Product not found."
        });
    }

    if (!product.isActive) {
        throw new ValidationError({
            product: "Cannot update an inactive product."
        });
    }


const oldImages = product.images.map(image => {
    if (typeof image === "string") {
        return image;
    }

    return {
        url: image.url,
        publicId: image.publicId
    };
});


    //  Extract update fields
    const {
        categoryId,
        name,
        description,
        ingredients,
        preparationMethod,
        storageInstructions,
        shelfLife,
        existingImages,
        newImages
    } = updateData;

    // 5. Validate category ID
    if (
        typeof categoryId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(categoryId)
    ) {
        throw new ValidationError({
            categoryId: "Please select a valid category."
        });
    }

    //  Check whether category exists and is active
    const category = await Category.findOne({
        _id: categoryId,
        isActive: true
    }).select("_id");

    if (!category) {
        throw new ValidationError({
            categoryId: "Selected category does not exist or is inactive."
        });
    }

    //  Validate product name
    const cleanedName = validateTextField(
        name,
        "productName",
        "Product name",
        2,
        100
    );

    if (
        !/^[A-Za-z0-9][A-Za-z0-9\s&'().-]*$/.test(cleanedName) ||
        !/[A-Za-z]/.test(cleanedName)
    ) {
        throw new ValidationError({
            productName: "Product name contains invalid characters."
        });
    }

    const normalizedName = cleanedName.replace(/\s+/g, " ");
    const nameNormalized = normalizedName.toLowerCase();

    //  Check duplicate product name
    const existingProduct = await Product.findOne({
        nameNormalized,
        _id: { $ne: productId }
    }).select("_id");

    if (existingProduct) {
        throw new ValidationError({
            productName: "A product with this name already exists."
        });
    }

    //  Validate description
    const cleanedDescription = validateTextField(
        description,
        "description",
        "Description",
        10,
        2000
    );

    //  Validate ingredients
    const cleanedIngredients = validateTextField(
        ingredients,
        "ingredients",
        "Ingredients",
        2,
        2000
    );

    //  Validate preparation method
    const cleanedPreparationMethod = validateTextField(
        preparationMethod,
        "preparationMethod",
        "Preparation method",
        10,
        3000
    );

    //  Validate storage instructions
    const cleanedStorageInstructions = validateTextField(
        storageInstructions,
        "storageInstructions",
        "Storage instructions",
        2,
        1000
    );

    //  Validate shelf life
    const cleanedShelfLife = validateShelfLife(shelfLife);

    //  Validate existing images
    if (!Array.isArray(existingImages)) {
        throw new ValidationError({
            images: "Invalid existing product images."
        });
    }

    // Create a lookup of images already stored in MongoDB
    const currentImagesMap = new Map();

    for (const image of product.images) {
        const identifier = getImageIdentifier(image);

        if (identifier) {
            currentImagesMap.set(identifier, image);
        }
    }

    // Verify every submitted existing image belongs to this product
    const selectedImageIdentifiers = existingImages.map(image => {
        const identifier = getImageIdentifier(image);

        if (!identifier || !currentImagesMap.has(identifier)) {
            throw new ValidationError({
                images: "One or more existing product images are invalid."
            });
        }

        return identifier;
    });

    // Prevent duplicate existing images
    if (
        new Set(selectedImageIdentifiers).size !==
        selectedImageIdentifiers.length
    ) {
        throw new ValidationError({
            images: "Duplicate existing images are not allowed."
        });
    }

    // Reconstruct existing images using trusted database values
    const retainedImages = selectedImageIdentifiers.map(
        identifier => currentImagesMap.get(identifier)
    );

    // 15. Validate newly uploaded images
    if (!Array.isArray(newImages)) {
        throw new ValidationError({
            images: "Invalid newly uploaded product images."
        });
    }

   
const cleanedNewImages = newImages.map(image => {

    const identifier = getImageIdentifier(image);

    if (!identifier) {
        throw new ValidationError({
            images: "One or more new product images are invalid."
        });
    }

    return {
        url: image.url.trim(),
        publicId: image.publicId.trim()
    };
});


    const finalImages = [
        ...retainedImages,
        ...cleanedNewImages
    ];

    validateProductImages(finalImages);

    const finalImageIdentifiers = new Set(
        finalImages.map(getImageIdentifier)
    );

    const removedImages = oldImages.filter(image => {
        return !finalImageIdentifiers.has(
            getImageIdentifier(image)
        );
    });

   
    const slug = normalizedName
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

    if (!slug) {
        throw new ValidationError({
            productName: "Unable to generate a valid product URL."
        });
    }

    try {
        product.categoryId = categoryId;
        product.name = normalizedName;
        product.nameNormalized = nameNormalized;
        product.slug = slug;
        product.description = cleanedDescription;
        product.ingredients = cleanedIngredients;
        product.preparationMethod = cleanedPreparationMethod;
        product.storageInstructions = cleanedStorageInstructions;
        product.shelfLife = cleanedShelfLife;
        product.images = finalImages;

        const updatedProduct = await product.save();

      return {
    product: updatedProduct,
    oldImages: removedImages
};

    } catch (error) {

        // Handle duplicate database indexes
        if (error.code === 11000) {

            if (error.keyPattern?.nameNormalized) {
                throw new ValidationError({
                    productName: "A product with this name already exists."
                });
            }

            if (error.keyPattern?.slug) {
                throw new ValidationError({
                    productName: "A product with this URL already exists."
                });
            }
        }

        throw error;
    }
};

    

const deactivateProductService = async (productId) => {
    
    
        if (   typeof productId !== "string" || !mongoose.Types.ObjectId.isValid(productId)  )   {
            
        throw new Error("Invalid product ID.");
    }
    
      const product = await Product.findById(productId);

    if (!product) {
        throw new Error("Product not found.");
    }
        if (!product.isActive) {
        throw new Error("Product is already inactive.");
    }
    
     product.isActive = false;

    await product.save();

    return product;
    
};






const restoreProductService = async (productId) => {
    
      if (
        typeof productId !== "string" ||
        !mongoose.Types.ObjectId.isValid(productId)
    ) {
        throw new Error("Invalid product ID.");
    }

     const product = await Product.findById(productId);

    if (!product) {
        throw new Error("Product not found.");
    }
    
    
    if (product.isActive) {
    throw new Error("Product is already active.");
}
    
      const category = await Category.findOne({
        _id: product.categoryId,
        isActive: true
    }).select("_id");
    
       if (!category) {
        throw new Error("Cannot restore product because its category is inactive.");
    }
    
    //check duplicate product names
    
      const existingProduct = await Product.findOne({
        nameNormalized: product.nameNormalized,
        _id: { $ne: productId },
        isActive: true
    }).select("_id");
    
    
       if (existingProduct) {
        throw new Error("Another active product already uses this name.");
    }
    
       product.isActive = true;

    await product.save();

    return product;

    
        
};











    
    


module.exports = {
    createProductService,
    getProductService,
    getPublicProductsService,
    getPublicProductByIdService,
    getProductByIdService,
    updateProductService,
    deactivateProductService,
    restoreProductService,
    checkPublicProductStatusService
};