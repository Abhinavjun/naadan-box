const PDFDocument = require("pdfkit");

const generateInvoicePdfService = async (invoice = {}) => {
    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({
                size: "A4",
                margin: 45,
                bufferPages: true
            });

            const chunks = [];
            doc.on("data", (chunk) => chunks.push(chunk));
            doc.on("end", () => resolve(Buffer.concat(chunks)));
            doc.on("error", (error) => reject(error));

            // ----------------------------------
            // 1. NAADAN BOX PALETTE & HELPERS
            // ----------------------------------
            const colors = {
                green: "#1B4D2E",
                greenDark: "#133821",
                gold: "#B8860B",
                goldSoft: "#E5C158",
                cream: "#FBF7EE",
                card: "#F8F3E6",
                white: "#FFFEFA",
                text: "#222222",
                muted: "#6C757D",
                border: "#E0DACF",
                discount: "#8A6500",
                paidBg: "#E6F3EA",
                paidText: "#1B4D2E",
                pendingBg: "#FDF3D7",
                pendingText: "#8A6500"
            };

            const pageWidth = doc.page.width; // 595.28
            const margin = 45;
            const contentWidth = pageWidth - margin * 2; // 505.28
            const rightEdge = pageWidth - margin;

            const safeInvoice = invoice && typeof invoice === "object" ? invoice : {};
            const seller = safeInvoice.seller || {};
            const customer = safeInvoice.customer || {};
            const payment = safeInvoice.payment || {};
            const amounts = safeInvoice.amounts || {};
            const items = Array.isArray(safeInvoice.items) ? safeInvoice.items : [];

            const formatCurrency = (amount) => {
                const numeric = Number(amount);
                const safeValue = Number.isFinite(numeric) ? numeric : 0;
                return `Rs. ${safeValue.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                })}`;
            };

            const formatDate = (date) => {
                if (!date) return "N/A";
                const parsed = new Date(date);
                if (Number.isNaN(parsed.getTime())) return "N/A";
                return parsed.toLocaleDateString("en-IN", {
                    timeZone: "Asia/Kolkata",
                    day: "2-digit",
                    month: "short",
                    year: "numeric"
                });
            };

            // ----------------------------------
            // 2. TOP ACCENT BAR & HEADER BANNER
            // ----------------------------------
            doc.rect(0, 0, pageWidth, 8).fill(colors.green);
            doc.rect(0, 8, pageWidth, 3).fill(colors.goldSoft);

            const headerTop = 28;
            doc
                .font("Helvetica-Bold")
                .fontSize(24)
                .fillColor(colors.green)
                .text("NAADAN BOX", margin, headerTop);

            doc
                .font("Helvetica")
                .fontSize(9.5)
                .fillColor(colors.muted)
                .text("Kerala Ready-to-Cook Curry Kits", margin, headerTop + 30);

            doc
                .font("Helvetica-Bold")
                .fontSize(8)
                .fillColor(colors.gold)
                .text("INVOICE", margin, headerTop + 46, {
                    characterSpacing: 1.2
                });

            // Invoice meta box (top-right)
            const metaBoxW = 205;
            const metaBoxH = 74;
            const metaBoxX = rightEdge - metaBoxW;
            doc
                .roundedRect(metaBoxX, headerTop - 2, metaBoxW, metaBoxH, 6)
                .fillAndStroke(colors.cream, colors.border);

            const paymentStatusText = String(payment.status || "Pending");
            const isPaid = paymentStatusText.toLowerCase() === "paid";

            const metaRows = [
                ["Invoice No.", String(safeInvoice.invoiceNumber || "-")],
                ["Issued Date", formatDate(safeInvoice.invoiceIssuedAt)],
                ["Order ID", String(safeInvoice.orderId || "-")],
                ["Payment", String(payment.method || "-")]
            ];

            metaRows.forEach(([label, val], idx) => {
                const rowY = headerTop + 7 + idx * 15;
                doc.font("Helvetica").fontSize(8).fillColor(colors.muted).text(label, metaBoxX + 10, rowY);
                doc
                    .font("Helvetica-Bold")
                    .fontSize(8.2)
                    .fillColor(colors.text)
                    .text(val, metaBoxX + 68, rowY, {
                        width: metaBoxW - 78,
                        align: "right",
                        ellipsis: true
                    });
            });

            // Status pill below meta box
            const pillW = 86;
            const pillH = 18;
            const pillX = rightEdge - pillW;
            const pillY = headerTop + metaBoxH + 5;
            doc
                .roundedRect(pillX, pillY, pillW, pillH, 9)
                .fill(isPaid ? colors.paidBg : colors.pendingBg);
            doc
                .font("Helvetica-Bold")
                .fontSize(7.5)
                .fillColor(isPaid ? colors.paidText : colors.pendingText)
                .text(paymentStatusText.toUpperCase(), pillX, pillY + 5, {
                    width: pillW,
                    align: "center"
                });

            // ----------------------------------
            // 3. SELLER & CUSTOMER CARDS
            // ----------------------------------
            const cardY = 152;
            const cardGap = 15;
            const cardW = (contentWidth - cardGap) / 2;

            const customerLines = [
                customer.fullName || "",
                customer.phone ? `Phone: ${customer.phone}` : "",
                customer.addressLine || "",
                [customer.city, customer.state].filter(Boolean).join(", ") +
                    (customer.pincode ? ` - ${customer.pincode}` : ""),
                customer.landmark ? `Landmark: ${customer.landmark}` : ""
            ].filter(Boolean);

            const sellerLines = [
                seller.name || "Naadan Box",
                seller.location || "",
                seller.email || ""
            ].filter(Boolean);

            const measureCardHeight = (lines) => {
                let h = 34;
                lines.forEach((line) => {
                    h += doc.heightOfString(line, { width: cardW - 24, font: "Helvetica", size: 8.8 }) + 4;
                });
                return Math.max(102, h + 10);
            };

            const cardH = Math.max(measureCardHeight(sellerLines), measureCardHeight(customerLines));

            const drawAddressCard = (x, title, lines) => {
                doc.roundedRect(x, cardY, cardW, cardH, 6).fillAndStroke(colors.card, colors.border);
                doc.rect(x, cardY, cardW, 3).fill(colors.gold);

                doc
                    .font("Helvetica-Bold")
                    .fontSize(8.5)
                    .fillColor(colors.green)
                    .text(title, x + 12, cardY + 11, { characterSpacing: 0.9 });

                let cursorY = cardY + 27;
                lines.forEach((line, i) => {
                    doc
                        .font(i === 0 ? "Helvetica-Bold" : "Helvetica")
                        .fontSize(8.8)
                        .fillColor(i === 0 ? colors.text : colors.muted)
                        .text(line, x + 12, cursorY, { width: cardW - 24 });
                    cursorY = doc.y + 3;
                });
            };

            drawAddressCard(margin, "FROM (SELLER)", sellerLines);
            drawAddressCard(margin + cardW + cardGap, "BILL TO (CUSTOMER)", customerLines);

            // ----------------------------------
            // 4. PRODUCT TABLE
            // ----------------------------------
            let tableY = cardY + cardH + 22;

            const col = {
                product: margin + 8,
                productW: 198,
                price: margin + 214,
                priceW: 66,
                qty: margin + 284,
                qtyW: 32,
                offer: margin + 320,
                offerW: 58,
                coupon: margin + 382,
                couponW: 56,
                total: margin + 442,
                totalW: 55
            };

            const drawTableHeader = (y) => {
                doc.roundedRect(margin, y, contentWidth, 28, 4).fill(colors.green);
                doc.font("Helvetica-Bold").fontSize(7.8).fillColor(colors.white);
                doc.text("PRODUCT", col.product, y + 10, { width: col.productW });
                doc.text("PRICE", col.price, y + 10, { width: col.priceW, align: "right" });
                doc.text("QTY", col.qty, y + 10, { width: col.qtyW, align: "center" });
                doc.text("OFFER", col.offer, y + 10, { width: col.offerW, align: "right" });
                doc.text("COUPON", col.coupon, y + 10, { width: col.couponW, align: "right" });
                doc.text("TOTAL", col.total, y + 10, { width: col.totalW, align: "right" });
            };

            drawTableHeader(tableY);
            tableY += 28;

            items.forEach((item, index) => {
                const variantPart = item.variantName ? ` (${item.variantName})` : "";
                const productLabel = `${item.productName || "Item"}${variantPart}`;

                doc.font("Helvetica").fontSize(8.3);
                const nameHeight = doc.heightOfString(productLabel, { width: col.productW });
                const rowHeight = Math.max(30, nameHeight + 14);

            const pageBottomLimit = 690;
const newPageTableStart = 36;
const tableHeaderHeight = 28;

if (rowHeight + tableHeaderHeight + newPageTableStart > pageBottomLimit) {
    throw new Error("Invoice product name is too long to fit on a page.");
}

if (tableY + rowHeight > pageBottomLimit) {
    doc.addPage();
    doc.rect(0, 0, pageWidth, 6).fill(colors.green);

    tableY = newPageTableStart;
    drawTableHeader(tableY);
    tableY += tableHeaderHeight;
}

                if (index % 2 === 1) {
                    doc.rect(margin, tableY, contentWidth, rowHeight).fill(colors.cream);
                }

                const textY = tableY + 8;
                doc.font("Helvetica-Bold").fontSize(8.3).fillColor(colors.text)
                    .text(productLabel, col.product, textY, { width: col.productW });

                doc.font("Helvetica").fontSize(8.2).fillColor(colors.text)
                    .text(formatCurrency(item.price), col.price, textY, { width: col.priceW, align: "right" })
                    .text(String(item.quantity ?? 0), col.qty, textY, { width: col.qtyW, align: "center" });

                const offerAmt = Number(item.offerDiscount || 0);
                const couponAmt = Number(item.couponDiscount || 0);

                doc.fillColor(offerAmt > 0 ? colors.discount : colors.muted)
                    .text(offerAmt > 0 ? `-${formatCurrency(offerAmt)}` : formatCurrency(0), col.offer, textY, {
                        width: col.offerW,
                        align: "right"
                    });

                doc.fillColor(couponAmt > 0 ? colors.discount : colors.muted)
                    .text(couponAmt > 0 ? `-${formatCurrency(couponAmt)}` : formatCurrency(0), col.coupon, textY, {
                        width: col.couponW,
                        align: "right"
                    });

                doc.font("Helvetica-Bold").fillColor(colors.green)
                    .text(formatCurrency(item.itemTotal), col.total, textY, { width: col.totalW, align: "right" });

                doc
                    .moveTo(margin, tableY + rowHeight)
                    .lineTo(rightEdge, tableY + rowHeight)
                    .lineWidth(0.5)
                    .strokeColor(colors.border)
                    .stroke();

                tableY += rowHeight;
            });

            // ----------------------------------
            // 5. PAYMENT INFO & SUMMARY BLOCK
            // ----------------------------------
        const summaryRows = [
    {
        label: "Subtotal",
        value: formatCurrency(amounts.subtotal),
        signed: false
    },
    {
        label: "Product Discount",
        value: `- ${formatCurrency(amounts.productDiscount)}`,
        signed: true
    },
    {
        label: "Coupon Discount",
        value: `- ${formatCurrency(amounts.couponDiscount)}`,
        signed: true
    },
    {
        label: "Shipping Charge",
        value: Number(amounts.shippingCharge || 0) === 0
            ? "FREE"
            : formatCurrency(amounts.shippingCharge),
        signed: false
    }
];
            const summaryW = 232;
            const summaryH = summaryRows.length * 20 + 52;
            const summaryX = rightEdge - summaryW;
            const paymentW = contentWidth - summaryW - 18;
            const blockHeight = Math.max(summaryH, 108);

            tableY += 20;
            if (tableY + blockHeight > 730) {
                doc.addPage();
                doc.rect(0, 0, pageWidth, 6).fill(colors.green);
                tableY = 44;
            }

            // Left: Payment information card
            doc.roundedRect(margin, tableY, paymentW, blockHeight, 6).fillAndStroke(colors.card, colors.border);
            doc.font("Helvetica-Bold").fontSize(8.5).fillColor(colors.green)
                .text("PAYMENT INFORMATION", margin + 14, tableY + 12, { characterSpacing: 0.8 });

            let payY = tableY + 30;
            doc.font("Helvetica").fontSize(8.8).fillColor(colors.text)
                .text(`Method: ${payment.method || "-"}`, margin + 14, payY)
                .text(`Status: ${paymentStatusText}`, margin + 14, payY + 16);

            if (payment.paymentReference) {
                doc
                    .fontSize(8.2)
                    .fillColor(colors.muted)
                    .text(`Reference: ${payment.paymentReference}`, margin + 14, payY + 34, {
                        width: paymentW - 28
                    });
            }

            // Right: Amount breakdown + Grand Total
            doc.roundedRect(summaryX, tableY, summaryW, summaryH, 6).fillAndStroke(colors.white, colors.border);

            let rowCursorY = tableY + 11;
            summaryRows.forEach((row) => {
                doc.font("Helvetica").fontSize(8.6).fillColor(colors.muted)
                    .text(row.label, summaryX + 12, rowCursorY, { width: 112 });
                doc.font(row.signed ? "Helvetica-Bold" : "Helvetica")
                    .fontSize(8.6)
                    .fillColor(row.signed ? colors.discount : colors.text)
                    .text(row.value, summaryX + 124, rowCursorY, { width: summaryW - 136, align: "right" });
                rowCursorY += 20;
            });

            const totalBarY = tableY + summaryH - 36;
            doc.rect(summaryX, totalBarY, summaryW, 36).fill(colors.green);
            doc.font("Helvetica-Bold").fontSize(10).fillColor(colors.goldSoft)
                .text("GRAND TOTAL", summaryX + 12, totalBarY + 13);
            doc.font("Helvetica-Bold").fontSize(11).fillColor(colors.white)
                .text(formatCurrency(amounts.finalAmount), summaryX + 100, totalBarY + 12, {
                    width: summaryW - 112,
                    align: "right"
                });

            // ----------------------------------
            // 6. PER-PAGE FOOTER
            // ----------------------------------
            const range = doc.bufferedPageRange();
            for (let i = 0; i < range.count; i++) {
                
                
               doc.switchToPage(range.start + i);

// Allow footer content inside the bottom margin area.
doc.page.margins.bottom = 0;

const footerY = doc.page.height - 62;
                
                
                
                
                doc
                    .moveTo(margin, footerY)
                    .lineTo(rightEdge, footerY)
                    .lineWidth(0.75)
                    .strokeColor(colors.border)
                    .stroke();

                doc.font("Helvetica-Bold").fontSize(8.5).fillColor(colors.green)
                    .text("Thank you for shopping with Naadan Box!", margin, footerY + 10, {
                        width: contentWidth - 90,
                        align: "left"
                    });

                doc.font("Helvetica").fontSize(8).fillColor(colors.muted)
                    .text(`Page ${i + 1} of ${range.count}`, rightEdge - 90, footerY + 10, {
                        width: 90,
                        align: "right"
                    });

                doc.fontSize(7.5).fillColor(colors.muted)
                    .text("This is a computer-generated invoice and does not require a signature.", margin, footerY + 24, {
                        width: contentWidth,
                        align: "left"
                    });
            }

            doc.end();
        } catch (error) {
            reject(error);
        }
    });
};

module.exports = { generateInvoicePdfService };