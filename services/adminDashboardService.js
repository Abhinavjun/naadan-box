
const Order = require("../models/orderModel");
const OrderItem = require("../models/orderItemModel");
const User = require("../models/userModel");
const Product = require("../models/productModel");
const WalletTransaction = require("../models/walletTransactionModel");


const getAdminDashboardService = async () => {

    // TOTAL COUNTS
    const totalOrders = await Order.countDocuments();

    const totalCustomers = await User.countDocuments();

    const totalProducts = await Product.countDocuments({
        isActive: true
    });


    // ORDER STATUS COUNTS
    const pendingOrders = await Order.countDocuments({
        orderStatus: "Pending Payment"
    });

    const placedOrders = await Order.countDocuments({
        orderStatus: "Placed"
    });

    const processingOrders = await Order.countDocuments({
        orderStatus: "Processing"
    });

    const shippedOrders = await Order.countDocuments({
        orderStatus: "Shipped"
    });

    const outForDeliveryOrders = await Order.countDocuments({
        orderStatus: "Out for Delivery"
    });

    const deliveredOrders = await Order.countDocuments({
        orderStatus: "Delivered"
    });

    const cancelledOrders = await Order.countDocuments({
        orderStatus: "Cancelled"
    });


    // TOTAL SUCCESSFUL PAYMENTS
    const paymentResult = await Order.aggregate([
        {
            $match: {
                paymentStatus: {
                    $in: ["Paid", "Refunded"]
                }
            }
        },
        {
            $group: {
                _id: null,
                totalRevenue: {
                    $sum: "$finalAmount"
                }
            }
        }
    ]);

    const totalPayments = paymentResult[0]?.totalRevenue || 0;


    // TOTAL REFUNDS
    const refundResult = await WalletTransaction.aggregate([
        {
            $match: {
                type: "CREDIT",
                source: {
                    $in: [
                        "CANCELLATION_REFUND",
                        "RETURN_REFUND"
                    ]
                }
            }
        },
        {
            $group: {
                _id: null,
                totalRefunds: {
                    $sum: "$amountPaise"
                }
            }
        }
    ]);

    const totalRefunds = (refundResult[0]?.totalRefunds || 0) / 100;


    // NET REVENUE
    const totalRevenue = Math.max( 0,totalPayments - totalRefunds );


    // RECENT FIVE ORDERS
    const recentOrders = await Order.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate("userId", "name email")
        .lean();


    return {
        totalOrders,
        totalCustomers,
        totalProducts,
        totalRevenue,

        pendingOrders,
        placedOrders,
        processingOrders,
        shippedOrders,
        outForDeliveryOrders,
        deliveredOrders,
        cancelledOrders,

        recentOrders
    };
};


module.exports = {
    getAdminDashboardService
};
