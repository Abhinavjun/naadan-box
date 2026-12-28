
const express = require("express");
const session = require("express-session");
const path = require("path");
const passport = require("./config/passport");

const userRoute = require("./routes/userRoute");
const profileRoutes = require("./routes/profileRoutes");
const adminRoute = require("./routes/adminRoute");
const categoryRoutes = require("./routes/categoryRoutes");
const productRoutes = require("./routes/productRoutes");
const offerRoutes = require("./routes/offerRoutes");
const publicProductRoutes = require("./routes/publicProductRoutes");
const productVariantRoutes = require("./routes/productVariantRoutes");
const inventoryRoutes = require("./routes/inventoryRoutes");
const cartRoutes = require("./routes/cartRoutes");
const wishlistRoutes = require("./routes/wishlistRoutes");
const orderRoutes = require("./routes/orderRoutes");
const returnRoutes = require("./routes/returnRoutes");
const walletRoutes = require("./routes/walletRoutes");
const couponRoutes = require("./routes/couponRoutes");


const razorpayWebhookRoutes = require("./routes/razorpayWebhookRoutes");




const cartCountMiddleware = require("./middleware/cartCountMiddleware");
const errorHandler = require("./middleware/errorMiddleware");
const { checkUserBlockStatus } = require("./middleware/authMiddleware");
const wishlistCountMiddleware = require("./middleware/wishlistCountMiddleware");
const MongoStore = require("connect-mongo").MongoStore;

const app = express();

app.set("trust proxy", 1);

app.use(
    "/webhooks/razorpay",
    express.raw({ type: "application/json" }),
    razorpayWebhookRoutes
);

// # MIDDLEWARE

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(passport.initialize());

// # SESSION COOKIE SETTINGS

const isProduction = process.env.NODE_ENV === "production";

// # USER SESSION

const userSession = session({
    name: "naadan_user_sid",
    secret: process.env.USER_SESSION_SECRET,
    store: MongoStore.create({
        mongoUrl: process.env.MONGODB_URI,
        collectionName: "user_sessions",
        ttl: 24 * 60 * 60
    }),
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: isProduction,
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000
    }
});

// # ADMIN SESSION

const adminSession = session({
    name: "naadan_admin_sid",
    secret: process.env.ADMIN_SESSION_SECRET,
    store: MongoStore.create({
        mongoUrl: process.env.MONGODB_URI,
        collectionName: "admin_sessions",
        ttl: 24 * 60 * 60
    }),
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: isProduction,
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000
    }
});

// # VIEW ENGINE

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// # STATIC FILES

app.use(express.static(path.join(__dirname, "public")));

app.use(
    "/uploads",
    express.static(path.join(__dirname, "uploads"))
);

// ==========================================
// ADMIN ROUTES
// ==========================================

// ADMIN MAIN ROUTES

app.use(
    "/admin",
    adminSession,
    adminRoute
);

// ADMIN CATEGORY API ROUTES

app.use(
    "/api/admin/categories",
    adminSession,
    categoryRoutes
);

// ADMIN PRODUCT API ROUTES

app.use(
    "/api/admin/products",
    adminSession,
    productRoutes
);


// ADMIN OFFER API ROUTES

app.use(
    "/api/admin/offers",
    adminSession,
    offerRoutes
);

app.use("/api/admin/coupons",adminSession, couponRoutes);


// ADMIN PRODUCT VARIANT API ROUTES

app.use(
    "/api/admin",
    adminSession,
    productVariantRoutes
);

// ADMIN INVENTORY API ROUTES

app.use(
    "/api/admin/inventory",
    adminSession,
    inventoryRoutes
);

// ==========================================
// USER SESSION
// ==========================================

// Initialize customer session for storefront requests.
// Admin routes above use only adminSession.

app.use(userSession);

app.use(checkUserBlockStatus);

app.use(cartCountMiddleware);
app.use(wishlistCountMiddleware);

// Make customer authentication status available in storefront EJS pages.

app.use((req, res, next) => {
    res.locals.currentPath = req.path;
    res.locals.isUserLoggedIn = Boolean(req.session?.userId);
    next();
});

// ==========================================
// PUBLIC PRODUCT API ROUTES
// ==========================================

app.use(
    "/api/products",
    publicProductRoutes
);

// ==========================================
// USER ROUTES
// ==========================================

// USER PROFILE ROUTES

app.use(
    "/profile",
    profileRoutes
);

// USER CART ROUTES

app.use(
    "/api/cart",
    cartRoutes
);


// USER WALLET ROUTES

app.use(
    "/wallet",
    walletRoutes
);


// USER WISHLIST ROUTES

app.use(
    "/api/wishlist",
    wishlistRoutes
);

// USER ORDER ROUTES

app.use(
    "/",
    orderRoutes
);

// USER RETURN ROUTES

app.use(
    "/",
    returnRoutes
);

// MAIN USER ROUTES

app.use(
    "/",
    userRoute
);

// ==========================================
// ERROR HANDLER
// ==========================================

app.use(errorHandler);

module.exports = app;
