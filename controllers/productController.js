const productService = require("../services/productService");
const fs = require("fs/promises");
const ValidationError = require("../utils/validationError");
const productVariantService = require("../services/productVariantService");
const inventoryService = require("../services/inventoryService");
const cloudinaryService = require("../services/cloudinaryService");



// this is helper for errors

const handleProductError = (error, res, next) => {
    if (error instanceof ValidationError) {
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message,
            errors: error.errors
        });
    }

    return next(error);
};



const cleanupTemporaryFiles = async (files = []) => {
    for (const file of files) {
        try {
            await fs.unlink(file.path);
        } catch (error) {
            console.error("Failed to remove temporary product image:", error.message);
        }
    }
};



const uploadProductImages = async (files, uploadedImages) => {

    for (const file of files) {

        const image = await cloudinaryService.uploadImageToCloudinary(
            file.path,
            "naadan-box/products"
        );

        uploadedImages.push(image);
    }

    return uploadedImages;
};



const deleteOldProductImages = async (oldImages = []) => {
    for (const image of oldImages) {

        if (image && typeof image === "object" && image.publicId) {
            try {
                await cloudinaryService.deleteImageFromCloudinary(image.publicId);

            } catch (error) {
                console.error("Failed to delete old Cloudinary image:", error.message);
            }

        } else if (typeof image === "string") {
            try {
                await fs.unlink(image);

            } catch (error) {
                console.error("Failed to delete old local image:", error.message);
            }
        }
    }
};


const createProduct = async (req, res, next) => {

    
    const uploadedImages = [];

    try {
        await uploadProductImages(
            req.files || [],
            uploadedImages
        );


        const product = await productService.createProductService({  ...req.body, images: uploadedImages});


        await cleanupTemporaryFiles(req.files || []);
        
        return res.status(201).json({
            success: true,
            message: "Product created successfully.",
            data: product
        });


    } catch (error) {

        for (const image of uploadedImages) {

            try { 
                await cloudinaryService.deleteImageFromCloudinary(    image.publicId   );

            } catch (deleteError) {

                console.error(
                    "Failed to delete uploaded Cloudinary image:",  deleteError.message
                );
             }
            }

             await cleanupTemporaryFiles(req.files || []);


        return handleProductError(error, res, next);

    }

};






 const getProducts = async(req,res,next) => {
    try {
         const products = await productService.getProductService({
            page : req.query.page,
            limit  : req.query.limit,
            search:req.query.search,
            categoryId : req.query.categoryId,
            status : req.query.status,
            sortBy: req.query.sortBy,
            minPrice: req.query.minPrice,
            maxPrice: req.query.maxPrice
         });


 return res.status(200).json({
            success: true,
            message: "Products fetched successfully.",
            data: products
        });



    }  catch (error) {
        next(error);
    }
 };
 
 
 


const getPublicProducts = async (req, res, next) => {
    try {
        const products = await productService.getPublicProductsService({
            page: req.query.page,
            limit: req.query.limit,
            search: req.query.search,
            categoryId: req.query.categoryId,
            sortBy: req.query.sortBy,
            minPrice: req.query.minPrice,
            maxPrice: req.query.maxPrice
        });

        return res.status(200).json({
            success: true,
            message: "Products fetched successfully.",
            data: products
        });
    } catch (error) {
        return next(error);
    }
};

 
 const getPublicProductById = async(req,res,next) => {
    try {
        const product =await productService.getPublicProductByIdService( req.params.productId);
     return res.status(200).json({
            success: true,
            message: "Product fetched successfully.",
            data: product
        });
    
        
    } catch (error) {
        return next (error);
    }
 };
 
 
 
 
 
 
 
const getPublicProductVariants = async (req, res, next) => {
    try {
        const product = await productService.getPublicProductByIdService(
            req.params.productId
        );

        const variants =
            await productVariantService.getVariantsByProductService(
                product._id.toString(),
                "active"
            );

        //  Collect variant IDs.
const variantIds = variants.map((variant) => variant._id.toString());

        //  Fetch available stock for all variants.
        const stockData =
            await inventoryService.getAvailableStockForVariantsService(
                variantIds
            );

        //  Create stock lookup map.
        const stockMap = new Map(
            stockData.map((item) => [
                item._id.toString(),
                item.availableStock
            ])
        );

        // 6. Attach stock information.
        const availableVariants = variants.map((variant) => {
            const availableStock =
                stockMap.get(variant._id.toString()) || 0;

            return {
                _id: variant._id,
                variantName: variant.variantName,
                price: variant.price,
                availableStock,
                isAvailable: availableStock > 0
            };
        });

        res.set("Cache-Control", "no-store");

        return res.status(200).json({
            success: true,
            message: "Product variants fetched successfully.",
            data: availableVariants
        });

    } catch (error) {
        return handleProductError(error, res, next);
    }
};

 
 
 
 
 // CHECK PUBLIC PRODUCT STATUS
const getPublicProductStatus = async (req, res, next) => {
    try {
        const isAvailable =
            await productService.checkPublicProductStatusService(
                req.params.productId
            );

        // Prevent browsers and intermediate caches from storing the status
        res.set("Cache-Control", "no-store");

        return res.status(200).json({
            success: true,
            isAvailable,
            code: isAvailable
                ? "PRODUCT_AVAILABLE"
                : "PRODUCT_UNAVAILABLE"
        });

    } catch (error) {

        if (error.message === "Invalid product ID.") {
            return res.status(400).json({
                success: false,
                isAvailable: false,
                code: "INVALID_PRODUCT_ID",
                message: error.message
            });
        }

        return next(error);
    }
};
 
 
 
 
 
 
 
 


 const getProductById = async(req,res,next) => {

try {
    const product = await productService.getProductByIdService(req.params.productId);

       return res.status(200).json({
            success: true,
            message: "Product fetched successfully.",
            data: product
        });

} catch(error)  {
    next(error);
}


 }
 
 
 
 
 const updateProduct = async (req,res,next) => {
    
    const uploadedImages = [];
    
    let updateSucceeded = false;
    
    try {
        
        if(typeof req.body.existingImages !== "string") {
            throw new ValidationError({images : "Existing images must be provided."});
        }
    
        
        let existingImages ;
        try {
            
            existingImages = JSON.parse (req.body.existingImages);
        } catch (error) {
            
            throw new ValidationError({images :"Invalid existing images format."});
        }
        
        if(!Array.isArray(existingImages)) {
            throw new ValidationError({images:"Existing images must be a valid array."});
        }
        
        await uploadProductImages(req.files || [],uploadedImages);
        
        
        const result = await productService.updateProductService(req.params.productId, 
            {...req.body,existingImages: existingImages,
                newImages : uploadedImages
            }
        );
        
        updateSucceeded = true;
        
        await cleanupTemporaryFiles(req.files || []);
        
        await deleteOldProductImages (result.oldImages || []);
        
        
        return res.status(200).json({
            success: true,
            message: "Product updated successfully.",
            data: result.product
        });
     
    }  catch (error) {

    if (!updateSucceeded) {
        for (const image of uploadedImages) {
            try {
                await cloudinaryService.deleteImageFromCloudinary(
                    image.publicId
                );
            } catch (deleteError) {
                console.error(
                    "Failed to delete newly uploaded Cloudinary image:",
                    deleteError.message
                );
            }
        }
    }

    await cleanupTemporaryFiles(req.files || []);

    return handleProductError(error, res, next);
}
        
    };
 
  
 
 
    const deactivateProduct = async(req,res,next) => {
        try {
            const product = await productService.deactivateProductService(  req.params.productId);
            
                return res.status(200).json({
            success: true,
            message: "Product deactivated successfully.",
            data: product
        });
            
        } catch (error) {
            return next(error);
        }
    };
    
    
    const restoreProduct = async(req,res,next) => {
        try {
            const product = await productService.restoreProductService(req.params.productId);
            
             return res.status(200).json({
            success: true,
            message: "Product restored successfully.",
            data: product
        });
            
        } catch (error) {
            return next(error)
        }
        
        
    };
        
        
module.exports = {
    createProduct,
    getProducts,
    getPublicProducts,
    getPublicProductById,
    getProductById,
    updateProduct,
    deactivateProduct,
    getPublicProductStatus,
    restoreProduct,
    getPublicProductVariants
};