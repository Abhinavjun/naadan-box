const path = require("path");

const {
 loginAdminService,
 getUsersService,
 getCustomersForExportService,
 updateUserBlockStatusService,
 getCustomerDetailsService
}=require("../services/adminService");



const adminOrderService = require("../services/adminOrderService");

const categoryService = require("../services/categoryService");
const productService = require("../services/productService");
const productVariantService = require("../services/productVariantService");
const inventoryService = require("../services/inventoryService");
const offerService = require("../services/offerService");
const couponService = require("../services/couponService");

const adminSalesReportService = require("../services/adminSalesReportService");




// load admin login
const loadAdminLogin=(req,res)=>{

 // prevent cache
 res.setHeader("Cache-Control","no-store, no-cache, must-revalidate, proxy-revalidate");
 res.setHeader("Pragma","no-cache");
 res.setHeader("Expires","0");

 // check admin session
 if(req.session&&req.session.adminId){
  return res.redirect("/admin/dashboard");
 }

 return res.render("admin/login",{
  error:null,
  email:""
 });
};

const adminLogin=async(req,res)=>{
 const email=req.body.email?.trim().toLowerCase();
 const password=req.body.password;

 if(!email||!password){
  return res.render("admin/login",{
   error:"Email and password are required.",
   email:email||""
  });
 }

 try{
  const admin=await loginAdminService(email,password);

  // create new session
  req.session.regenerate(error=>{
   if(error){
    console.error("Admin session regeneration error:",error);

    return res.render("admin/login",{
     error:"Something went wrong. Please try again.",
     email:email
    });
   }

   req.session.adminId=admin._id.toString();

   req.session.admin={
    id:admin._id.toString(),
    name:admin.name,
    email:admin.email
   };

   return res.redirect("/admin/dashboard");
  });

 }catch(error){
  console.error("Admin login error:",error);

  if(error.message==="ADMIN_INACTIVE"){
   return res.render("admin/login",{
    error:"Your admin account is inactive.",
    email:email
   });
  }

  return res.render("admin/login",{
   error:"Invalid email or password.",
   email:email
  });
 }
};

const adminLogout=(req,res)=>{
 req.session.destroy(error=>{
  if(error){
   console.error("Admin logout error:",error);
   return res.redirect("/admin/dashboard");
  }

res.clearCookie("naadan_admin_sid");
  return res.redirect("/admin/login");
 });
};

const loadAdminDashboard=(req,res)=>{
 return res.render("admin/dashboard",{
  admin:req.session.admin
 });
};

const loadUsers=async(req,res)=>{
 const page=req.query.page;
 const search=req.query.search;
 const status=req.query.status;





 try{
  const data=await getUsersService(page,search,status);

  // checking ajax request
  if(req.headers.accept?.includes("application/json")){
   return res.status(200).json({
    success:true,
    ...data
   });
  }

  return res.render("admin/customers",{
   ...data,
   admin:req.session.admin
  });

 }catch(error){
  console.error("Load users error:",error);

  // ajax error
  if(req.headers.accept?.includes("application/json")){
   return res.status(500).json({
    success:false,
    message:"Unable to load customers. Please try again."
   });
  }

  return res.status(500).render("admin/customers",{
   users:[],
   currentPage:1,
   totalPages:0,
   totalUsers:0,
   search:search||"",
   status:status||"all",
   admin:req.session.admin,
   error:"Unable to load customers. Please try again."
  });
 }
};

// export customers
const exportCustomers=async(req,res)=>{
 try{
  const customers=await getCustomersForExportService();

  const headers=[
   "Name",
   "Email",
   "Phone",
   "Email Verification",
   "Account Status",
   "Joined Date"
  ];

  // create csv rows
  const rows=customers.map(customer=>[
   customer.name||"",
   customer.email||"",
   customer.phone||"",
   customer.isVerified?"Verified":"Not Verified",
   customer.isBlocked?"Blocked":"Active",
   customer.createdAt
    ?new Date(customer.createdAt).toLocaleDateString("en-IN")
    :""
  ]);

  // create csv
  const csvData=[headers,...rows];

  const csv=csvData
   .map(row=>{
    return row
     .map(value=>{
      return `"${String(value).replace(/"/g,'""')}"`;
     })
     .join(",");
   })
   .join("\n");

  // csv response
  res.setHeader("Content-Type","text/csv");
  res.setHeader(
   "Content-Disposition",
   'attachment; filename="naadan-box-customers.csv"'
  );

  return res.send(csv);

 }catch(error){
  console.error("Export customers error:",error);

  return res.status(500).json({
   success:false,
   message:"Unable to export customers."
  });
 }
};

// update customer block status
const updateUserBlockStatus=async(req,res)=>{
 const userId=req.params.userId;
 const isBlocked=req.body.isBlocked;

 // check status
 if(typeof isBlocked!=="boolean"){
  return res.status(400).json({
   success:false,
   message:"Invalid block status."
  });
 }

 try{
  const user=await updateUserBlockStatusService(userId,isBlocked);

  let message="Customer unblocked successfully.";

  if(isBlocked){
   message="Customer blocked successfully.";
  }

  return res.status(200).json({
   success:true,
   message:message,
   isBlocked:user.isBlocked
  });

 }catch(error){
  console.error("Update customer block status error:",error);

  if(error.message==="INVALID_USER_ID"){
   return res.status(400).json({
    success:false,
    message:"Invalid customer ID."
   });
  }

  if(error.message==="USER_NOT_FOUND"){
   return res.status(404).json({
    success:false,
    message:"Customer not found."
   });
  }

  return res.status(500).json({
   success:false,
   message:"Unable to update customer status."
  });
 }
};

// load customer details
const loadCustomerDetails=async(req,res)=>{
 const userId=req.params.userId;

 try{
  const customer=await getCustomerDetailsService(userId);

  return res.render("admin/customer-details",{
   admin:req.session.admin,
   customer:customer
  });

 }catch(error){
  console.error("Load customer details error:",error);

  if(error.message==="INVALID_USER_ID"){
   return res.status(400).send("Invalid customer ID.");
  }

  if(error.message==="USER_NOT_FOUND"){
   return res.status(404).send("Customer not found.");
  }

  return res.status(500).send("Unable to load customer details.");
 }
};





const loadCategories = async (req, res, next) => {
    try {
        return res.render("admin/categories", {
            pageTitle: "Categories",
            showSearch: false,
            admin: req.session.admin,
            activePage : "categories"
        });
    } catch (error) {
        next(error);
    }
};




// LOAD OFFERS
const loadOffers = (req, res) => {
    return res.render("admin/offers", {
        pageTitle: "Offers",
        showSearch: false,
        admin: req.session.admin,
        activePage: "offers"
    });
};

const loadAddCategory = async (req, res, next) => {
    try {
        return res.render("admin/addCategory", {
            pageTitle: "Add Category",
            showSearch: false,
            admin: req.session.admin
        });
    } catch (error) {
        next(error);
    }
};

const loadCategoryDetails = async (req, res, next) => {
    try {
        return res.render("admin/category-details", {
            pageTitle: "Category Details",
            showSearch: false,
            admin: req.session.admin
        });
    } catch (error) {
        next(error);
    }
};


const loadEditCategory = async (req, res, next) => {
    try {
        return res.render("admin/editCategory", {
            pageTitle: "Edit Category",
            showSearch: false,
            admin: req.session.admin
        });
    } catch (error) {
        next(error);
    }
};

// # ADMIN PRODUCT PAGES

const loadProducts = (req, res) => {
    return res.render("admin/products", {
        pageTitle: "Products",
        showSearch: false,
        admin: req.session.admin,
        activePage: "products"
    });
};

const loadAddProduct = async (req, res, next) => {
    try {
        const result = await categoryService.getCategoriesService({
            page: 1,
            limit: 100,
            status: "active"
        });

        return res.render("admin/addProduct", {
            pageTitle: "Add Product",
            admin: req.session.admin,
            activePage: "products",
            categories: result.categories
        });

    } catch (error) {
        return next(error);
    }
};


const loadProductDetails = async (req, res, next) => {
    try {
        const product = await productService.getProductByIdService(
            req.params.productId
        );

        const imageUrls = (product.images || []).map((image) => {
            return `/uploads/products/${path.basename(image)}`;
        });

        return res.render("admin/product-details", {
            pageTitle: "Product Details",
            admin: req.session.admin,
            activePage: "products",
            product: {
                ...product,
                images: imageUrls
            }
        });

    } catch (error) {
        return next(error);
    }
};


const loadEditProduct = async (req, res, next) => {
    try {
        const [product, result] = await Promise.all([
            productService.getProductByIdService(req.params.productId),
            categoryService.getCategoriesService({
                page: 1,
                limit: 100,
                status: "active"
            })
        ]);

        return res.render("admin/editProduct", {
            pageTitle: "Edit Product",
            admin: req.session.admin,
            activePage: "products",
            product,
            categories: result.categories
        });

    } catch (error) {
        return next(error);
    }
};

const loadProductVariants = async (req,res,next) => {
    try {
        const productId = req.params.productId;
        
        
        const [product, variants] = await Promise.all([productService.getProductByIdService(productId),productVariantService.getVariantsByProductService(productId,"all")]);
    
          return res.render("admin/productVariants", {
            pageTitle: "Manage Variants",
            admin: req.session.admin,
            activePage: "products",
            product,
            variants
        });
        
        
    } catch(error) {
        return next(error);
    } 
};





const loadInventory = async (req, res, next) => {
    try {
        const { productId, variantId } = req.params;

        const [product, variants] = await Promise.all([
            productService.getProductByIdService(productId),
            productVariantService.getVariantsByProductService(
                productId,
                "all"
            )
        ]);

        const variant = variants.find(
            item => item._id.toString() === variantId
        );

        if (!variant) {
            return res.status(404).send("Product variant not found.");
        }

     const page = Number(req.query.page || 1);
const limit = Number(req.query.limit || 10);
const status = req.query.status || "all";

const result = await inventoryService.getInventoryBatchesService(
    variantId,
    status,
    page,
    limit
);
        return res.render("admin/inventory", {
            pageTitle: "Inventory Management",
            admin: req.session.admin,
            activePage: "inventory",
            product,
            variant,
            inventoryBatches: result.inventoryBatches,
            pagination: result.pagination,
            status: req.query.status || "all"
        });

    } catch (error) {
        return next(error);
    }
};

// LOAD INVENTORY DASHBOARD
const loadInventoryDashboard = (req, res) => {
    return res.render("admin/inventoryDashboard", {
        pageTitle: "Inventory Dashboard",
        admin: req.session.admin,
        activePage: "inventory"
    });
};


const loadOrders = async(req,res,next) => {
    
    
    try {
        const data = await adminOrderService.getAdminOrdersService(req.query);
        
        return res.render("admin/orders",{
            
             pageTitle: "Order Management",
            admin: req.session.admin,
            activePage: "orders",
            ...data,
            search: req.query.search || "",
            status: req.query.status || "All",
            sortBy: req.query.sortBy || "createdAt",
            sortOrder: req.query.sortOrder || "desc"
            
            
            
        });
        
    } catch (error) {
        return next (error);
    }
    
};



const loadOrderDetails = async ( req, res,next) => {
    try {
        
        const {orderId} = req.params;
        
        const {order , orderItems} = await adminOrderService.getAdminOrderDetailsService(orderId);
        
        return res.render('admin/orderDetails' ,
             { pageTitle :"Order Details", 
                admin: req.session.admin,
                activePage : "orders",
                order,
                orderItems
              });
        
    } catch(error) {
        
        
        return next(error)
    }
};





const updateOrderStatus = async(req,res,next) => {
    try {
        
        const {orderId} = req.params;
        const {orderStatus } = req.body;
        
        
        const updatedOrder = await adminOrderService.updateOrderStatusService(orderId,orderStatus);
        
        return res.status(200).json({success: true,
            message : "Order status updated successfully" ,
            order : updatedOrder
        });
        
        
    } catch(error) {
        return next(error);
    }
};


const confirmCodPayment = async(req,res,next) => {
    
    try {
        const {orderId} = req.params;
        const updatedOrder = await adminOrderService.confirmCodPaymentService(orderId);
        
        return res.status(200).json({
            success: true ,
            message : "COD payment confirmed successfully.",
            order : updatedOrder
        });
    }  catch(error) {
        return next(error);
        
    }
    
};


const cancelAdminOrder = async(req,res,next) => {
    try {
        
        const {orderId , itemId} = req.params;
        
        const cancellationReason = req.body?. cancellationReason ?? null;
        
        const cancellationData = await adminOrderService.cancelAdminOrderService(orderId, itemId || null , cancellationReason);
        
        return res.status(200).json({
            success : true,
            message : "Order cancelled successfully",
            ...cancellationData
        });
        
        
    } catch (error) {
        return next(error);
    }
};


const loadAddOffer = async(req,res,next) => {
    try {
        const [categoryResult , productResult] = await Promise.all([categoryService.getCategoriesService
            ({page:1 ,  limit :100 , status :"active" }),
            
            productService.getProductService({page : 1, limit : 100 , status : "active"})

    
    ]);
    
    
    const products = productResult.products.filter( product => product.categoryId && product.categoryId.isActive);
    
    
    return res.render("admin/addOffer", 
        {pageTitle : "Add Offer",
            admin :req.session.admin,
            activePage :"offers",
            categories : categoryResult.categories,
            products
            
        });
    
    
    } catch(error) {
        return next(error);
    }
};

const loadEditOffer = async (req, res, next) => {
    try {
        const offerId = req.params.offerId;

        const [offer, categoryResult, productResult] = await Promise.all([
            offerService.getOfferByIdService(offerId),

            categoryService.getCategoriesService({
                page: 1,
                limit: 100,
                status: "active"
            }),

            productService.getProductService({
                page: 1,
                limit: 100,
                status: "active"
            })
        ]);

        const categories = categoryResult.categories;

        const products = productResult.products.filter(
            product => product.categoryId && product.categoryId.isActive
        );

        return res.render("admin/editOffer", {
            pageTitle: "Edit Offer",
            admin: req.session.admin,
            activePage: "offers",
            offer,
            categories,
            products
        });

    } catch (error) {
        return next(error);
    }
};


const loadCoupons = (req,res) => {
    
    return res.render("admin/coupons",
        {pageTitle : "Coupons",showSearch: false ,
            admin : req.session.admin , 
            activePage : "coupons"
        });
    
};


const loadAddCoupon = (req,res) => {
    return res.render("admin/addCoupon", {pageTitle :"Add Coupon",
        admin : req.session.admin,
        activePage :"coupons"
        
    });
    
};


const loadEditCoupon = async(req,res,next) => {
    
    try {
        
        const couponId = req.params.couponId;
        
        const coupon = await couponService.getCouponByIdService(couponId);
        
        const editCoupon = couponService.prepareCouponForEdit(coupon);
        
        
  
        
          return res.render("admin/editCoupon", {
            pageTitle: "Edit Coupon",
            admin: req.session.admin,
            activePage: "coupons",
            coupon : editCoupon
        });

        
        
    } catch (error) {
        
        return next(error);
    }
    
    
    
};







const loadSalesReport = async (req, res, next) => {

    try {

        const data = await adminSalesReportService.getSalesReportService(
            req.query
        );

        return res.render("admin/salesReports", {

            pageTitle: "Sales Reports",

            admin: req.session.admin,

            activePage: "salesReports",

            ...data,

            selectedPeriod: req.query.period || "daily",

            startDate: req.query.startDate || "",

            endDate: req.query.endDate || ""

        });

    } catch (error) {

        return next(error);

    }

};



const exportSalesReportExcel = async (req, res, next) => {
    try {

        const workbook =
            await adminSalesReportService.generateSalesReportExcelService(
                req.query
            );

        res.setHeader(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );

        res.setHeader(
            "Content-Disposition",
            'attachment; filename="Naadan-Box-Sales-Report.xlsx"'
        );

        await workbook.xlsx.write(res);

        return res.end();

    } catch (error) {
        return next(error);
    }
};




module.exports = {
    loadAdminLogin,
    adminLogin,
    adminLogout,
    loadAdminDashboard,
    loadUsers,
    updateUserBlockStatus,
    loadCustomerDetails,
    exportCustomers,

    loadCategories,
    loadAddCategory,
    loadCategoryDetails,
    loadEditCategory,

    loadProducts,
    loadAddProduct,
    loadProductDetails,
    loadEditProduct,
    loadProductVariants,
    loadInventory,
    loadInventoryDashboard,
    loadOrders,
    loadOrderDetails,
    updateOrderStatus,
    confirmCodPayment,
    cancelAdminOrder,
    loadOffers,
    loadAddOffer ,
    loadEditOffer, 
    loadCoupons,
    loadAddCoupon ,
    loadEditCoupon ,
    loadSalesReport,
    exportSalesReportExcel
};