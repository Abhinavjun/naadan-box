console.log("PRODUCT STATUS SCRIPT LOADED");
const productStatusElement = document.querySelector("#productStatus");

let productUnavailable = false;
let productStatusCheckInProgress = false;
let productlastInteractionCheck = 0;

// REDIRECT WHEN PRODUCT BECOMES UNAVAILABLE
const redirectToProducts = () => {
    if (productUnavailable) return;

    productUnavailable = true;

    window.location.replace("/products");
};


// CHECK PRODUCT STATUS
const checkProductStatus = async () => {

    if (productUnavailable || productStatusCheckInProgress) return;

    if (!productStatusElement) return;

    productStatusCheckInProgress = true;

    try {
        const productId = productStatusElement.dataset.productId;

        if (!productId) {
            console.error("Product ID is missing.");
            return;
        }

        const response = await fetch(
            `/api/products/${encodeURIComponent(productId)}/status`,
            {
                method: "GET",
                headers: {
                    "Accept": "application/json"
                },
                cache: "no-store"
            }
        );

        const data = await response.json();

        // PRODUCT IS UNAVAILABLE
        if (response.ok && data.isAvailable === false) {
            redirectToProducts();
            return;
        }

        // INVALID PRODUCT ID
        if (response.status === 400) {
            redirectToProducts();
            return;
        }

        if (!response.ok) {
            console.error(
                "Product status check failed:",
                data.message
            );
        }

    } catch (error) {
        console.error("Product status check error:", error);

    } finally {
        productStatusCheckInProgress = false;
    }
};


// INITIAL STATUS CHECK
checkProductStatus();


// PERIODIC STATUS CHECK - EVERY 10 SECONDS
setInterval(() => {

    if (document.visibilityState === "visible") {
        checkProductStatus();
    }

}, 10000);


// CHECK STATUS WHEN USER CLICKS
document.addEventListener("click", () => {

    const now = Date.now();
    
    // Prevent excessive requests from rapid clicks
    if (now - productlastInteractionCheck < 1000) return;

    productlastInteractionCheck = now;

    checkProductStatus();
});


// CHECK AGAIN WHEN USER RETURNS TO THE TAB
document.addEventListener("visibilitychange", () => {

    if (document.visibilityState === "visible") {
        checkProductStatus();
    }

});
