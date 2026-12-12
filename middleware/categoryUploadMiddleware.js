
const multer = require("multer");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const uploadDirectory = path.join(
    __dirname,
    "..",
    "uploads",
    "categories"
);

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        fs.mkdir(uploadDirectory, { recursive: true }, (error) => {
            if (error) return cb(error);
            cb(null, uploadDirectory);
        });
    },

    filename: (req, file, cb) => {
        cb(null, crypto.randomUUID());
    },
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp",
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
        files: 1,
    },
});

const validateImage = async (req, res, next) => {
    const file = req.file;

    // Allow category updates without uploading a new image.
    if (!file) return next();

    try {
        const allowedFormats = {
            jpeg: "jpg",
            png: "png",
            webp: "webp",
        };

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

        if (
            !Number.isInteger(metadata.width) ||
            !Number.isInteger(metadata.height) ||
            metadata.width < 1 ||
            metadata.height < 1 ||
            metadata.width * metadata.height > 20_000_000
        ) {
            throw new Error("INVALID_IMAGE_DIMENSIONS");
        }

        try {
            await sharp(file.path, {
                limitInputPixels: 20_000_000,
            }).stats();
        } catch (error) {
            throw new Error("INVALID_IMAGE_CONTENT");
        }

        const extension = allowedFormats[metadata.format];
        const newFilename = `${file.filename}.${extension}`;
        const newPath = path.join(file.destination, newFilename);

        await fs.promises.rename(file.path, newPath);

      file.filename = newFilename;
file.path = newPath;

// Public URL used by the frontend.
file.publicPath = `/uploads/categories/${newFilename}`;

return next();

    } catch (error) {
        try {
            await fs.promises.unlink(file.path);
        } catch (cleanupError) {
            if (cleanupError.code !== "ENOENT") {
                console.error(
                    "Failed to clean up category image:",
                    cleanupError.message
                );
            }
        }

        return next(error);
    }
};

const categoryUploadMiddleware = (req, res, next) => {
    upload.single("image")(req, res, (error) => {
        if (error) return next(error);
        return validateImage(req, res, next);
    });
};

categoryUploadMiddleware.single = () => categoryUploadMiddleware;

module.exports = categoryUploadMiddleware;