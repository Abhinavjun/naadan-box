
const multer = require("multer");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");





const handleUploadError = (error, res, next) => {
    const errorMessages = {
        LIMIT_FILE_SIZE: "Each image must be smaller than 5 MB.",
        LIMIT_FILE_COUNT: "You can upload a maximum of 6 images.",
        LIMIT_UNEXPECTED_FILE: "You can upload a maximum of 6 images.",
        INVALID_IMAGE_TYPE: "Only JPEG, PNG and WebP images are allowed.",
        INVALID_IMAGE_CONTENT: "One or more uploaded images are corrupted or invalid.",
        INVALID_IMAGE_DIMENSIONS: "Image dimensions are invalid or exceed the allowed limit."
    };

    const message = errorMessages[error.message];

 if (!message) {
    return next(error);
}

    const statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;

    return res.status(statusCode).json({
        success: false,
        message: "Please correct the highlighted fields.",
        errors: {
            images: message
        }
    });
};



// Store uploads in a fixed directory inside the project.
const uploadDirectory = path.join(__dirname, "..", "uploads", "products");

// Allow the directory to be created automatically.
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        fs.mkdir(uploadDirectory, { recursive: true }, (err) => {
            if (err) return cb(err);
            cb(null, uploadDirectory);
        });
    },

    // Never use the original filename supplied by the user.
filename: (req, file, cb) => {
    const filename = crypto.randomUUID();
    cb(null, filename);
},
});



// Validate uploaded file MIME type
const fileFilter = (req, file, cb) => {
    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!allowedTypes.includes(file.mimetype)) {
        
            
        
        return cb(new Error("INVALID_IMAGE_TYPE"));
    }

    return cb(null, true);
};



const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 6,
    },
});






// Validate the actual contents of uploaded files.
const validateImages = async (req, res, next) => {
    const files = req.files || [];

    try {
        const allowedFormats = {
            jpeg: "jpg",
            png: "png",
            webp: "webp",
        };

        for (const file of files) {
            // Check the real image format, not the browser's MIME type.

            
        let metadata;

try {
    metadata = await sharp(file.path, {
        limitInputPixels: 20_000_000,
    }).metadata();
} catch (error) {
    throw new Error("INVALID_IMAGE_CONTENT");
}

            if (!metadata.format || !allowedFormats[metadata.format]) {
              throw new Error("INVALID_IMAGE_TYPE");
            }

            // Reject images with missing or excessive dimensions.
            if (
                !Number.isInteger(metadata.width) ||
                !Number.isInteger(metadata.height) ||
                metadata.width < 1 ||
                metadata.height < 1 ||
                metadata.width * metadata.height > 20_000_000
            ) {
                throw new Error("INVALID_IMAGE_DIMENSIONS");
            }

            // Force Sharp to decode the image to detect corrupted image data.
           try {
    await sharp(file.path, {
        limitInputPixels: 20_000_000,
    }).stats();
} catch (error) {
    throw new Error("INVALID_IMAGE_CONTENT");
}

            // Give the file a trusted extension based on its real format.
            const extension = allowedFormats[metadata.format];
            const newFilename = `${file.filename}.${extension}`;
            const newPath = path.join(file.destination, newFilename);

          const oldPath = file.path;

await fs.promises.rename(oldPath, newPath);

// Update immediately after successful rename.
file.path = newPath;
file.filename = newFilename;
        }

        return next();
    } catch (error) {
        // Remove files uploaded in this request if validation fails.
        await Promise.all(
            files.map(async (file) => {
                try {
                    await fs.promises.unlink(file.path);
                } catch (cleanupError) {
                    if (cleanupError.code !== "ENOENT") {
                        console.error(
                            "Failed to clean up uploaded file:",
                            cleanupError.message
                        );
                    }
                }
            })
        );

return handleUploadError(error, res, next);    
}
};



const uploadProducts = (req, res, next) => {
    upload.array("images", 6)(req, res, (error) => {
        if (error) {
            return handleUploadError(error, res, next);
        }

        return next();
    });
};

// Keep the existing Multer API and expose the validation middleware.
uploadProducts.validateImages = validateImages;

module.exports = uploadProducts;