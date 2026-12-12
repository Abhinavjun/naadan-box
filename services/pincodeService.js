
const axios = require("axios");

// GET PINCODE DETAILS
const getPincodeDetails = async (pincode) => {

    if (
        typeof pincode !== "string" ||
        !/^\d{6}$/.test(pincode)
    ) {
        throw new Error("INVALID_PINCODE");
    }

    try {

        const response = await axios.get(
            `${process.env.PINCODE_API_URL}/pincode/${pincode}`,
            { timeout: 5000 }
        );

        const result = response.data?.[0];

        if (
            !result ||
            result.Status !== "Success" ||
            !Array.isArray(result.PostOffice) ||
            result.PostOffice.length === 0
        ) {
            throw new Error("PINCODE_NOT_FOUND");
        }

        const postOffice = result.PostOffice[0];

        return {
            pincode,
            state: postOffice.State,
            district: postOffice.District,
            city: postOffice.Name
        };

    } catch (error) {

        // Preserve known validation errors.
        if (
            error.message === "INVALID_PINCODE" ||
            error.message === "PINCODE_NOT_FOUND"
        ) {
            throw error;
        }

        console.error("Pincode API error:", error);

        throw new Error("PINCODE_SERVICE_ERROR");
    }
};

// VALIDATE PINCODE AND STATE
const validatePincodeState = async (pincode, state) => {

    if (typeof state !== "string" || !state.trim()) {
        throw new Error("INVALID_STATE");
    }

    const details = await getPincodeDetails(pincode);

    const pincodeState = details.state.trim().toLowerCase();
    const enteredState = state.trim().toLowerCase();

    if (pincodeState !== enteredState) {
        throw new Error("PINCODE_STATE_MISMATCH");
    }

    return details;
};

module.exports = {
    getPincodeDetails,
    validatePincodeState
};
