
const cloudinary = require("../config/cloudinary");

const uploadImageToCloudinary = async (filePath, folder) => {

    if (typeof filePath !== "string" || !filePath.trim()) {
        throw new Error("Valid image file path is required.");
    }

    if (typeof folder !== "string" || !folder.trim()) {
        throw new Error("Valid Cloudinary folder is required.");
    }

    const result = await cloudinary.uploader.upload(filePath, {
        folder,
        resource_type: "image",
        use_filename: false,
        unique_filename: true,
        overwrite: false
    });

    if (!result.secure_url || !result.public_id) {
        throw new Error("Cloudinary upload failed.");
    }

    return {
        url: result.secure_url,
        publicId: result.public_id
    };
};


const deleteImageFromCloudinary = async (publicId) => {

    if (typeof publicId !== "string" || !publicId.trim()) {
        throw new Error("Valid Cloudinary public ID is required.");
    }

    const result = await cloudinary.uploader.destroy(
        publicId,
        {
            resource_type: "image",
            invalidate: true
        }
    );

    if (result.result !== "ok" && result.result !== "not found") {
        throw new Error("Cloudinary image deletion failed.");
    }

    return result;
};



const deleteImagesFromCloudinary = async (publicIds) => {

    if (!Array.isArray(publicIds)) {
        throw new Error("Public IDs must be an array.");
    }

    const validPublicIds = publicIds.filter(
        publicId => typeof publicId === "string" && publicId.trim()
    );

    const uniquePublicIds = [...new Set(
        validPublicIds.map(publicId => publicId.trim())
    )];

    const results = await Promise.allSettled(
        uniquePublicIds.map(publicId =>
            deleteImageFromCloudinary(publicId)
        )
    );

    const failed = results
        .map((result, index) => ({
            publicId: uniquePublicIds[index],
            error: result.status === "rejected"
                ? result.reason.message
                : null
        }))
        .filter(item => item.error);

    return {
        deletedCount: results.length - failed.length,
        failed
    };
};


module.exports = {
    uploadImageToCloudinary,
    deleteImageFromCloudinary,
    deleteImagesFromCloudinary
};
