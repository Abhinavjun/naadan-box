
const {
    getUserAddresses,
    addAddress,
    updateAddress,
    deleteAddress
} = require("../services/addressService");

const { getPincodeDetails } = require("../services/pincodeService");
const ValidationError = require("../utils/validationError");



const checkUserAuthentication = (req, res) => {
    if (!req.session?.userId) {
        res.status(401).json({
            success: false,
            message: "Please log in to continue."
        });

        return false;
    }

    return true;
};



const prepareAddressData = (body) => {

    // Keep invalid request bodies unchanged.
    // The service will reject them through validateAddress().
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return body;
    }

    const addressData = { ...body };

    // Convert only valid form values into booleans.
    if (body.isDefault === "true") {
        addressData.isDefault = true;
    } else if (body.isDefault === "false") {
        addressData.isDefault = false;
    }

   

    return addressData;
};


// HANDLE ERRORS

const handleError = (res, error) => {

    if (error instanceof ValidationError) {
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message,
            errors: error.errors
        });
    }

    // STEP 2: Handle known service errors.
    const knownErrors = {
        INVALID_ADDRESS_ID: {
            status: 400,
            message: "Invalid address."
        },

        ADDRESS_NOT_FOUND: {
            status: 404,
            message: "Address not found."
        },

        PINCODE_NOT_FOUND: {
            status: 400,
            message: "This PIN code does not exist."
        },

        PINCODE_STATE_MISMATCH: {
            status: 400,
            message: "The PIN code does not belong to the selected state."
        },

        PINCODE_SERVICE_ERROR: {
            status: 503,
            message: "Unable to verify the PIN code right now. Please try again."
        },
        INVALID_PINCODE: {
    status: 400,
    message: "Please enter a valid six-digit PIN code."
},
    };

    const knownError = knownErrors[error.message];

    if (knownError) {
        return res.status(knownError.status).json({
            success: false,
            message: knownError.message
        });
    }


    if (error.name === "ValidationError") {
        return res.status(400).json({
            success: false,
            message: "Invalid address details."
        });
    }

    if (error.name === "CastError") {
        return res.status(400).json({
            success: false,
            message: "Invalid address details."
        });
    }

    if (error.code === 11000) {
        return res.status(409).json({
            success: false,
            message: "This address operation conflicts with an existing record."
        });
    }

    console.error("Address controller error:", error);

    return res.status(500).json({
        success: false,
        message: "Unable to process address right now. Please try again."
    });
};



const loadAddresses = async (req, res) => {

    try {

        if (!checkUserAuthentication(req, res)) {
            return;
        }

        const addresses = await getUserAddresses(req.session.userId);

        return res.json({
            success: true,
            addresses
        });

    } catch (error) {

        return handleError(res, error);
    }
};


// CREATE ADDRESS

const createAddress = async (req, res) => {

    try {

        if (!checkUserAuthentication(req, res)) {
            return;
        }

        const addressData = prepareAddressData(req.body);

        const address = await addAddress(
            req.session.userId,
            addressData
        );

        return res.status(201).json({
            success: true,
            message: "Address added successfully.",
            address
        });

    } catch (error) {

        return handleError(res, error);
    }
};


// UPDATE ADDRESS

const editAddress = async (req, res) => {

    try {

       
        if (!checkUserAuthentication(req, res)) {
            return;
        }

        
        const addressData = prepareAddressData(req.body);

        
        const address = await updateAddress(
            req.session.userId,
            req.params.id,
            addressData
        );

        return res.json({
            success: true,
            message: "Address updated successfully.",
            address
        });

    } catch (error) {

        return handleError(res, error);
    }
};


// DELETE ADDRESS

const removeAddress = async (req, res) => {

    try {

        if (!checkUserAuthentication(req, res)) {
            return;
        }

        await deleteAddress(
            req.session.userId,
            req.params.id
        );

        return res.json({
            success: true,
            message: "Address deleted successfully."
        });

    } catch (error) {

        return handleError(res, error);
    }
};


// VERIFY PIN CODE

const checkPincode = async (req, res) => {

    try {

        if (!checkUserAuthentication(req, res)) {
            return;
        }

        const details = await getPincodeDetails(req.params.pincode);

        return res.json({
            success: true,
            pincode: details.pincode,
            city: details.city,
            state: details.state
        });

    } catch (error) {

        return handleError(res, error);
    }
};



module.exports = {
    loadAddresses,
    checkPincode,
    createAddress,
    editAddress,
    removeAddress
};
