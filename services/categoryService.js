const mongoose = require("mongoose");

const Category = require("../models/categoryModel");

const normalizeCategoryName = (name) => {
  return name.trim().replace(/\s+/g, " ");
};
const escapeRegex = (value) => {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};





const isValidCloudinaryImage = image => (
    image !== null &&
    typeof image === "object" &&
    !Array.isArray(image) &&
    typeof image.url === "string" &&
    /^https:\/\/res\.cloudinary\.com\/.+/.test(image.url.trim()) &&
    typeof image.publicId === "string" &&
    image.publicId.trim().length > 0
);



// CREATE CATEGORY

const createCategoryService = async (categoryData) => {

    if (
        !categoryData ||
        typeof categoryData !== "object" ||
        Array.isArray(categoryData)
    ) {
        throw new Error("Invalid category data.");
    }

    const { name, image } = categoryData;
  
if (typeof name !== "string") {
  throw new Error("Category name must be a string.");
}


if (!isValidCloudinaryImage(image)) {
    throw new Error("A valid Cloudinary category image is required.");
}

  const normalizedName = normalizeCategoryName(name);

  if (normalizedName.length < 2) {
    throw new Error("Category name must be at least 2 characters");
  }
  if(normalizedName.length > 50 ){
    throw new Error("Category name cannot exceed 50 characters");
    
  }

  const nameNormalized = normalizedName.toLowerCase();

  // Check for existing category

  const existingCategory = await Category.findOne({
    nameNormalized,
  });

  if (existingCategory) {
    if (!existingCategory.isActive) {
      throw new Error(
        "Category already exists but is inactive. Restore it instead."
      );
    }

    throw new Error("Category already exists.");
  }
  
  
  
  
  
   
  
  

  // Generate slug

  const slug = nameNormalized
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
    
    if(!slug) {
      throw new Error("Category name must contain at least one English letter or number.")
    }

  try {
    
 const category = await Category.create({
    name: normalizedName,
    nameNormalized,
    slug,
    image: {
        url: image.url.trim(),
        publicId: image.publicId.trim()
    },
});
    return category;
  } catch (error) {
    // Handles duplicate-key race condition
    if (error.code === 11000) {
      throw new Error("Category already exists.");
    }

    throw error;
  }
};



// GET CATEGORIES

const getCategoriesService = async ({
  page = 1,
  limit = 10,
  search = "",
  status = "all",
}) => {
  page = Number(page);
  limit = Number(limit);
  
  if( typeof search !== "string") {
    throw new Error("Search must be a string.");
  }
  
  const normalizedSearch = search.trim().replace(/\s+/g, " ");
  
if (normalizedSearch.length > 50) {
  throw new Error("Search cannot exceed 50 characters.");
}

  // Validate page

  if (!Number.isSafeInteger(page) || page < 1) {
    throw new Error("Page must be a positive integer.");
  }

  // Validate limit

  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw new Error("Limit must be between 1 and 100.");
  }

  // Validate status

  const allowedStatuses = ["all", "active", "inactive"];

  if (
    typeof status !== "string" ||
    !allowedStatuses.includes(status)
  ) {
    throw new Error(
      "Status must be all, active, or inactive."
    );
  }

  // Build query

  const query = {};

  if (status === "active") {
    query.isActive = true;
  }

  if (status === "inactive") {
    query.isActive = false;
  }

  // Search

  if (normalizedSearch) {
  query.name = {
    $regex: escapeRegex(normalizedSearch),
    $options: "i",
  };
}
  
  
 


  const skip = (page - 1) * limit;
  
  
  if (!Number.isSafeInteger(skip)) {
  throw new Error("Invalid pagination values.");
}

  const [categories, total] = await Promise.all([
    Category.find(query)
      .sort({ createdAt: -1 , _id: -1})
      .skip(skip)
      .limit(limit)
      .lean(),

    Category.countDocuments(query),
  ]);

  return {
    categories,
    pagination: {
      currentPage: page,
      limit,
      totalCategories: total,
      totalPages: Math.ceil(total / limit),
    },
  };
};





// GET ACTIVE CATEGORIES FOR USER HOMEPAGE

const getActiveCategoriesService = async () => {
    const categories = await Category.find({
        isActive: true
    })
        .select("name image slug")
        .sort({ createdAt: -1 })
        .lean();

    return categories;
};



// GET CATEGORY BY ID


const getCategoryByIdService = async (categoryId) => {
  if (!categoryId) {
    throw new Error("Category ID is required.");
  }

  if (
    typeof categoryId !== "string" ||
    !/^[0-9a-fA-F]{24}$/.test(categoryId)
) {
    throw new Error("Invalid category ID.");
}


  const category = await Category.findById(categoryId);

  if (!category) {
    throw new Error("Category not found.");
  }

  return category;
};



// UPDATE CATEGORY

const updateCategoryService = async (categoryId, updateData) => {

    if (
        !updateData ||
        typeof updateData !== "object" ||
        Array.isArray(updateData)
    ) {
        throw new Error("Invalid category update data.");
    }

    const { name, image } = updateData;  
  
  
  if (!categoryId) {
    throw new Error("Category ID is required.");
  }

  if (
    typeof categoryId !== "string" ||
    !/^[0-9a-fA-F]{24}$/.test(categoryId)
) {
    throw new Error("Invalid category ID.");
}

  if (
    (name === undefined || name === null) &&
    (image === undefined || image === null)
  ) {
    throw new Error("Nothing to update.");
  }

  if (name !== undefined && typeof name !== "string") {
    throw new Error("Category name must be a string.");
  }
  

if (image !== undefined && !isValidCloudinaryImage(image)) {
    throw new Error("A valid Cloudinary category image is required.");
}

  // Find existing category

  const category = await Category.findById(categoryId);

  if (!category) {
    throw new Error("Category not found.");
  }

  // Store old image before changing it

const oldImage = category.image
    ? typeof category.image === "object"
        ? { ...category.image }
        : category.image
    : null;
    
    
  // Update name if provided

  if (name !== undefined) {
    const normalizedName = normalizeCategoryName(name);

  if (normalizedName.length < 2 || normalizedName.length > 50) {
  throw new Error(
    "Category name must be between 2 and 50 characters."
  );
}

    const nameNormalized = normalizedName.toLowerCase();

    // Check for duplicate category name

    const existingCategory = await Category.findOne({
      nameNormalized,
      _id: { $ne: categoryId },
    });

    if (existingCategory) {
      throw new Error(
        "Another category with this name already exists."
      );
    }

    // Generate new slug

    const slug = nameNormalized
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
      
      if(!slug) {
        throw new Error ( "Category name must contain at least one English letter or number.")
      }

    category.name = normalizedName;
    category.nameNormalized = nameNormalized;
    category.slug = slug;
  }

// Update image if provided.
if (image !== undefined) {
    category.image = {
        url: image.url.trim(),
        publicId: image.publicId.trim()
    };
}

  try {
    
await category.save();

    return {
      category,
      oldImage,
    };

  } catch (error) {
    if (error.code === 11000) {
      throw new Error("Category already exists.");
    }

    throw error;
  }
};

// DEACTIVATE CATEGORY

const deactivateCategoryService = async (categoryId) => {
  if (!categoryId) {
    throw new Error("Category ID is required.");
  }

if (
    typeof categoryId !== "string" ||
    !/^[0-9a-fA-F]{24}$/.test(categoryId)
) {
    throw new Error("Invalid category ID.");
}

  const category = await Category.findById(categoryId);

  if (!category) {
    throw new Error("Category not found.");
  }

  if (!category.isActive) {
    throw new Error("Category already inactive.");
  }

  category.isActive = false;

  await category.save();

  return category;
};



const restoreCategoryService = async(categoryId) => {
  if(!categoryId) {
     throw new Error("Category ID is required")
  }

  
  if (
    typeof categoryId !== "string" ||
    !/^[0-9a-fA-F]{24}$/.test(categoryId)
) {
    throw new Error("Invalid category ID.");
}

  const category = await Category.findById(categoryId);
  if(!category) {
    throw new Error("Category not found");
  }
  if(category.isActive) {
    throw new Error("Category is already active");
  }
  category.isActive = true;

  await category.save();

  return category;
} ;

// EXPORT SERVICES

module.exports = {
  createCategoryService,
  getCategoriesService,
  getCategoryByIdService,
  updateCategoryService,
  deactivateCategoryService,
  restoreCategoryService,
  getActiveCategoriesService
};