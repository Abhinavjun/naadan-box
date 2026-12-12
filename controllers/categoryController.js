const categoryService = require("../services/categoryService");
const fs = require("fs/promises");
const cloudinaryService = require("../services/cloudinaryService");
const path = require("path");




const cleanupTemporaryFiles = async (file) => {
    if(!file?.path) {
        return;
    }
    try {
        await fs.unlink(file.path);
    }  catch (error) {
        if(error.code !== "ENONET") {
            console.error("Failed to remove temporary category image:", error.message);
            
        }
    }
};


const uploadCategoryImage = async(file) => {
    if(!file) {
        return null;
    }
    
    return cloudinaryService.uploadImageToCloudinary(file.path,"naadan-box/categories");
};




const deleteOldCategoryImage = async(image) => {
    if(!image || typeof image !== "object" || typeof image.publicId !== "string") {
        
        return;
    }
    try {
        await cloudinaryService.deleteImageFromCloudinary(image.publicId);
    } catch (error) {
        console.error("failed to delete the old category image:", error);
    }
    
    
}




// GET CATEGORY IMAGE DISK PATH

const getCategoryImageDiskPath = (imagePath) => {
    if (!imagePath) return null;

    const filename = path.basename(
        String(imagePath).replace(/\\/g, "/")
    );

    return path.join(
        __dirname,
        "..",
        "uploads",
        "categories",
        filename
    );
};



const handleCategoryError = (error, res, next) => {
    let statusCode = 500;
    let message = "Something went wrong. Please try again.";

    const errorMessage = error.message || "";

    // Duplicate category
    if (
        error.code === 11000 ||
        errorMessage.includes("already exists") ||
        errorMessage.includes("Another category")
    ) {
        statusCode = 409;

        if (errorMessage.includes("inactive")) {
            message = "This category already exists but is inactive. Please restore it.";       
        } else {
            message = "A category with this name already exists.";
        }
    }

    // Category not found
    else if (
        errorMessage === "Category not found." ||
        errorMessage === "Category not found"
    ) {
        statusCode = 404;
        message = "Category not found. It may have been removed.";
    }

    // Already active or inactive
    else if (
        errorMessage === "Category already inactive." ||
        errorMessage === "Category is already active"
    ) {
        statusCode = 409;
        message = errorMessage;
    }

    // Invalid category ID
    else if (
        errorMessage.includes("Category ID") ||
        errorMessage.includes("category ID")
    ) {
        statusCode = 400;
        message = errorMessage;
    }

    // Other category validation errors
    else if (
        errorMessage.startsWith("Category") ||
        errorMessage.startsWith("Invalid category") ||
        errorMessage.startsWith("Search") ||
        errorMessage.startsWith("Page") ||
        errorMessage.startsWith("Limit") ||
        errorMessage.startsWith("Status") ||
        errorMessage === "Nothing to update." ||
        errorMessage.startsWith("Invalid pagination")
    ) {
        statusCode = 400;
        message = errorMessage;
    }

    // Mongoose validation error
    else if (error.name === "ValidationError") {
        statusCode = 400;
        message = "Please check the category information and try again.";
    }

    // Unexpected errors go to the central error handler.
    if (statusCode === 500) {
        return next(error);
    }

    return res.status(statusCode).json({
        success: false,
        message
    });
};

// CREATE CATEGORY

const createCategory = async(req,res,next) => {
    let uploadedImage = null;
    let categoryCreated = false;
    
    try {
        if(!req.file) {
            throw new Error("Category image is required");
        }
        uploadedImage = await uploadCategoryImage(req.file);
        
        
        const category = await categoryService.createCategoryService({...req.body, image :uploadedImage});
        
        
        categoryCreated = true;
        
         return res.status(201).json({
            success: true,
            message: "Category created successfully",
            data: category
        });  
        
    } catch (error) {
        
        if(uploadedImage && !categoryCreated) {
            await deleteOldCategoryImage(uploadedImage);
        }
        
    return handleCategoryError(error,res,next);
    }  finally {
        await cleanupTemporaryFiles(req.files);
    }
    
    
    
}

// GET CATEGORIES

const getCategories = async (req, res, next) => {
    try {
        const result = await categoryService.getCategoriesService(
            req.query
        );

        return res.status(200).json({
            success: true,
            message: "Categories fetched successfully",
            data: result,
        });
    } catch (error) {
        return handleCategoryError(error,res,next);
    }
};


// GET CATEGORY BY ID

const getCategoryById = async (req, res, next) => {
    try {
        const category = await categoryService.getCategoryByIdService(
            req.params.categoryId
        );

        return res.status(200).json({
            success: true,
            message: "Category fetched successfully",
            data: category,
        });
    } catch (error) {
        return handleCategoryError(error,res,next);
    }
};


// UPDATE CATEGORY
 
const updateCategory = async(req,res,next) => {
    let uploadedImage =  null;
    let updateSucceeded = false;
    
    try {
        
        const updateData = {...req.body} ;
        if(req.file) {
            uploadedImage = await uploadCategoryImage(req.file);
            uploadData.image = uploadedImage;
            
        }
        
        const result = await categoryService.updateCategoryService(req.params.categoryId,updateData);
        
        
        const {category, oldImage} = result;
        updateSucceeded = true;
        
        // delete after the successfull update
        if(uploadedImage && oldImage) {
            await deleteOldCategoryImage(oldImage);
        }
        
        return res.status(200).json({
            success:true,
            message :"Category updated successfully",
            data : category
        });
        
    } catch (error) {
        
        if(uploadedImage && !updateSucceeded) {
            await deleteOldCategoryImage(uploadImage);
        }
        
        return handleCategoryError(error,res,next) 
        
    } finally {
        await cleanupTemporaryFiles(req.file);
    }
}

// DEACTIVATE CATEGORY

const deactivateCategory = async (req, res, next) => {
    try {
        const category =
            await categoryService.deactivateCategoryService(
                req.params.categoryId
            );

        return res.status(200).json({
            success: true,
            message: "Category deactivated successfully",
            data: category,
        });
    } catch (error) {
        return handleCategoryError(error,res,next);
    }
};



const restoreCategory = async(req,res,next) => {
    try {
         const category = await categoryService.restoreCategoryService(
            req.params.categoryId
        );


          return res.status(200).json({
            success: true,
            message: "Category restored successfully",
            data: category,
        });
    }
catch (error) {
    return handleCategoryError(error,res,next);
}



};


// EXPORT CONTROLLERS

module.exports = {
    createCategory,
    getCategories,
    getCategoryById,
    updateCategory,
    deactivateCategory,restoreCategory
};