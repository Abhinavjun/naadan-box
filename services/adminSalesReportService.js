const Order = require("../models/orderModel");
const WalletTransaction = require("../models/walletTransactionModel");

const ValidationError = require("../utils/validationError");
const ExcelJS = require("exceljs");



const getSalesReportService = async (query) => {

    if (!query || typeof query !== "object" || Array.isArray(query)) {
        throw new ValidationError({
            report: "Invalid sales report request."
        });
    }


    const {
        period = "daily",
        startDate,
        endDate
    } = query;


    const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata"
    }).format(new Date());


    let reportStartDate;
    let reportEndDate;


    // DAILY REPORT
    if (period === "daily" || period === "today") {

        reportStartDate = today;
        reportEndDate = today;

    }


    // WEEKLY REPORT (Monday to Sunday)
    else if (period === "weekly") {

        const currentDate = new Date(`${today}T00:00:00Z`);

        const currentDay = currentDate.getUTCDay();

        const daysFromMonday = (currentDay + 6) % 7;

        currentDate.setUTCDate(   currentDate.getUTCDate() - daysFromMonday);

        reportStartDate = currentDate.toISOString().slice(0, 10);


        currentDate.setUTCDate(currentDate.getUTCDate() + 6);

        reportEndDate = currentDate.toISOString().slice(0, 10);

    }


    // MONTHLY REPORT (kept from the previous service)
    else if (period === "monthly") {

        const currentMonth = today.slice(0, 7);

        reportStartDate = `${currentMonth}-01`;

        const nextMonth = new Date(`${currentMonth}-01T00:00:00Z`);

        nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);

        nextMonth.setUTCDate(0);

        reportEndDate = nextMonth.toISOString().slice(0, 10);

    }


    // YEARLY REPORT
    else if (period === "yearly") {

        const currentYear = today.slice(0, 4);

        reportStartDate = `${currentYear}-01-01`;

        reportEndDate = `${currentYear}-12-31`;

    }


    // CUSTOM DATE REPORT
    else if (period === "custom") {

        const isValidDate = (date) => {

            if (
                typeof date !== "string" ||
                !/^\d{4}-\d{2}-\d{2}$/.test(date)
            ) {
                return false;
            }

            const parsedDate = new Date(`${date}T00:00:00Z`);

            return (
                !Number.isNaN(parsedDate.getTime()) &&
                parsedDate.toISOString().slice(0, 10) === date
            );

        };


        if (
            !isValidDate(startDate) ||
            !isValidDate(endDate) ||
            startDate > endDate
        ) {
            throw new ValidationError({
                dateRange: "Please provide a valid date range."
            });
        }


        reportStartDate = startDate;
        reportEndDate = endDate;

    }


    else {

        throw new ValidationError({
            period: "Invalid sales report period."
        });

    }


    // Convert the selected dates into IST timestamps.
    const start = new Date(
        `${reportStartDate}T00:00:00+05:30`
    );


    // Find the next day after the selected end date.
    const nextDay = new Date(`${reportEndDate}T00:00:00Z`);

    nextDay.setUTCDate(nextDay.getUTCDate() + 1);

    const nextDayString = nextDay.toISOString().slice(0, 10);

    const end = new Date(
        `${nextDayString}T00:00:00+05:30`
    );


    // Find successfully paid orders.
    const orders = await Order.find({

        paymentStatus: {
            $in: ["Paid", "Refunded"]
        },

        paymentCompletedAt: {
            $gte: start,
            $lt: end
        }

    })
    .select(`
        _id
        orderId
        paymentCompletedAt
        finalAmount
        productDiscount
        couponDiscount
    `)
    .lean();


    // Get the IDs of all selected orders.
    const orderIds = orders.map(order => order._id);


    // Find cancellation refunds linked to these orders.
    let refundTransactions = [];

    if (orderIds.length > 0) {

        refundTransactions = await WalletTransaction.find({

            type: "CREDIT",

            source: "CANCELLATION_REFUND",

            referenceId: {
                $in: orderIds
            }

        })
        .select("referenceId amountPaise")
        .lean();

    }


    // Store refund totals against each order.
    const refundMap = new Map();

    for (const transaction of refundTransactions) {

        const orderId = transaction.referenceId.toString();

        const previousRefund = refundMap.get(orderId) || 0;

        refundMap.set(
            orderId,
            previousRefund + transaction.amountPaise
        );

    }


    // Overall report totals (all amounts in paise).
    let remainingSalesPaise = 0;

    let cancellationRefundsPaise = 0;

    let productDiscountPaise = 0;

    let couponDiscountPaise = 0;


    // Store daily report information.
    const dailySalesMap = new Map();


    // Calculate every order.
    for (const order of orders) {

        const orderId = order._id.toString();


        // Convert order amount from rupees to paise.
        const remainingAmountPaise = Math.round(
            order.finalAmount * 100
        );


        if (
            !Number.isFinite(order.finalAmount) ||
            order.finalAmount < 0 ||
            !Number.isSafeInteger(remainingAmountPaise) ||
            Math.abs(
                order.finalAmount * 100 - remainingAmountPaise
            ) > 0.000001
        ) {
            throw new ValidationError({
                amount: "Invalid order amount found in sales report."
            });
        }


        // Get the refund amount for this order.
        const refundAmountPaise = refundMap.get(orderId) || 0;


        if (
            !Number.isSafeInteger(refundAmountPaise) ||
            refundAmountPaise < 0
        ) {
            throw new ValidationError({
                amount: "Invalid cancellation refund amount."
            });
        }


        // Convert product discount into paise.
        const productDiscount = order.productDiscount || 0;

        const productDiscountInPaise = Math.round(
            productDiscount * 100
        );


        // Convert coupon discount into paise.
        const couponDiscount = order.couponDiscount || 0;

        const couponDiscountInPaise = Math.round(
            couponDiscount * 100
        );


        // Validate discount values.
        if (
            !Number.isFinite(productDiscount) ||
            productDiscount < 0 ||
            !Number.isSafeInteger(productDiscountInPaise) ||
            Math.abs(
                productDiscount * 100 - productDiscountInPaise
            ) > 0.000001 ||

            !Number.isFinite(couponDiscount) ||
            couponDiscount < 0 ||
            !Number.isSafeInteger(couponDiscountInPaise) ||
            Math.abs(
                couponDiscount * 100 - couponDiscountInPaise
            ) > 0.000001
        ) {
            throw new ValidationError({
                discount: "Invalid discount amount found in sales report."
            });
        }


        // Add to overall totals.
        remainingSalesPaise += remainingAmountPaise;

        cancellationRefundsPaise += refundAmountPaise;

        productDiscountPaise += productDiscountInPaise;

        couponDiscountPaise += couponDiscountInPaise;


        // Get the payment completion date in IST.
        const saleDate = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Kolkata"
        }).format(new Date(order.paymentCompletedAt));


        // Create a daily entry if it does not exist.
        if (!dailySalesMap.has(saleDate)) {

            dailySalesMap.set(saleDate, {

                date: saleDate,

                orders: 0,

                grossSalesPaise: 0,

                cancellationRefundsPaise: 0,

                netSalesPaise: 0,

                productDiscountPaise: 0,

                couponDiscountPaise: 0

            });

        }


        const dailyData = dailySalesMap.get(saleDate);


        // Update daily totals.
        dailyData.orders += 1;

        dailyData.grossSalesPaise +=
            remainingAmountPaise + refundAmountPaise;

        dailyData.cancellationRefundsPaise += refundAmountPaise;

        dailyData.netSalesPaise += remainingAmountPaise;

        dailyData.productDiscountPaise += productDiscountInPaise;

        dailyData.couponDiscountPaise += couponDiscountInPaise;

    }


    // Calculate final sales totals.
    const grossSalesPaise =
        remainingSalesPaise + cancellationRefundsPaise;

    const totalDiscountPaise =
        productDiscountPaise + couponDiscountPaise;


    // Convert daily report data into an array.
    const dailyBreakdown = [...dailySalesMap.values()]

        .sort((a, b) => a.date.localeCompare(b.date))

        .map(day => ({

            date: day.date,

            orders: day.orders,

            grossSales: day.grossSalesPaise / 100,

            cancellationRefunds:
                day.cancellationRefundsPaise / 100,

            netSales: day.netSalesPaise / 100,

            productDiscount: day.productDiscountPaise / 100,

            couponDiscount: day.couponDiscountPaise / 100,

            totalDiscount:
                (
                    day.productDiscountPaise +
                    day.couponDiscountPaise
                ) / 100

        }));


    // Return the complete sales report.
    return {

        period,

        dateRange: {

            startDate: reportStartDate,

            endDate: reportEndDate

        },

        summary: {

            totalOrders: orders.length,

            // Total order amount before cancellation refunds.
            grossSales: grossSalesPaise / 100,

            // Same figure exposed with an order-amount label.
            totalOrderAmount: grossSalesPaise / 100,

            cancellationRefunds:
                cancellationRefundsPaise / 100,

            netSales: remainingSalesPaise / 100,

            productDiscount: productDiscountPaise / 100,

            couponDiscount: couponDiscountPaise / 100,

            totalDiscount: totalDiscountPaise / 100

        },

        dailyBreakdown

    };

};


const generateSalesReportExcelService = async (query) => {

    const report = await getSalesReportService(query);

    const workbook = new ExcelJS.Workbook();

    workbook.creator = "Naadan Box";
    workbook.created = new Date();

    // SUMMARY SHEET
    const summarySheet = workbook.addWorksheet("Sales Summary");

    summarySheet.columns = [
        { header: "Metric", key: "metric", width: 30 },
        { header: "Amount / Count", key: "value", width: 22 }
    ];

    summarySheet.addRows([
        { metric: "Report Period", value: report.period },
        { metric: "Start Date", value: report.dateRange.startDate },
        { metric: "End Date", value: report.dateRange.endDate },
        { metric: "Total Orders", value: report.summary.totalOrders },
        { metric: "Gross Sales", value: report.summary.grossSales },
        { metric: "Cancellation Refunds", value: report.summary.cancellationRefunds },
        { metric: "Net Sales", value: report.summary.netSales },
        { metric: "Product Discount", value: report.summary.productDiscount },
        { metric: "Coupon Discount", value: report.summary.couponDiscount },
        { metric: "Total Discount", value: report.summary.totalDiscount }
    ]);

    summarySheet.getRow(1).font = { bold: true };
    summarySheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE8EFE9" }
    };

    // DAILY BREAKDOWN SHEET
    const dailySheet = workbook.addWorksheet("Daily Breakdown");

    dailySheet.columns = [
        { header: "Date", key: "date", width: 16 },
        { header: "Orders", key: "orders", width: 12 },
        { header: "Gross Sales", key: "grossSales", width: 18 },
        { header: "Cancellation Refunds", key: "cancellationRefunds", width: 24 },
        { header: "Net Sales", key: "netSales", width: 18 },
        { header: "Product Discount", key: "productDiscount", width: 20 },
        { header: "Coupon Discount", key: "couponDiscount", width: 20 },
        { header: "Total Discount", key: "totalDiscount", width: 18 }
    ];

    dailySheet.addRows(report.dailyBreakdown);

    // Format headers
    dailySheet.getRow(1).font = { bold: true };
    dailySheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE8EFE9" }
    };

    // Format monetary columns
    [
        "grossSales",
        "cancellationRefunds",
        "netSales",
        "productDiscount",
        "couponDiscount",
        "totalDiscount"
    ].forEach((column) => {
        dailySheet.getColumn(column).numFmt = '₹#,##0.00';
    });

    [
        "grossSales",
        "cancellationRefunds",
        "netSales",
        "productDiscount",
        "couponDiscount",
        "totalDiscount"
    ].forEach((column) => {
        summarySheet.getCell(
            summarySheet.getColumn("value").letter +
            (report.summary.totalOrders >= 0 ? "1" : "1")
        );
    });

    return workbook;
};


module.exports = {
    getSalesReportService , generateSalesReportExcelService
};