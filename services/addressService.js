
const mongoose = require("mongoose");
const Address = require("../models/addressModel");
const ValidationError = require("../utils/validationError");
const { validatePincodeState } = require("./pincodeService");


const validateAddress = (data) => {
    const errors = {};

    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new ValidationError({
            address: "Invalid address details."
        });
    }

    const allowedFields = [
        "fullName",
        "phone",
        "addressLine",
        "state",
        "pincode",
        "landmark",
        "addressType",
        "isDefault"
    ];

    const invalidFields = Object.keys(data).filter(
        (field) => !allowedFields.includes(field)
    );

    if (invalidFields.length > 0) {
        throw new ValidationError({
            address: "Unexpected address fields provided."
        });
    }

    
    if (
        typeof data.fullName !== "string" ||
        !/^[A-Za-z][A-Za-z .'-]*$/.test(data.fullName.trim()) ||
        data.fullName.trim().length < 3 ||
        data.fullName.trim().length > 50
    ) {
        errors.fullName = "Enter a valid full name.";
    }



    if (
        typeof data.phone !== "string" ||
        !/^\d{10}$/.test(data.phone.trim())
    ) {
        errors.phone = "Phone number must contain exactly 10 digits.";
    }


    if (
        typeof data.addressLine !== "string" ||
        data.addressLine.trim().length < 5 ||
        data.addressLine.trim().length > 200
    ) {
        errors.addressLine = "Address must be between 5 and 200 characters.";
    }



    if (
        typeof data.state !== "string" ||
        !/^[A-Za-z]+(?:[A-Za-z .'-]*[A-Za-z])?$/.test(data.state.trim()) ||
        data.state.trim().length < 2 ||
        data.state.trim().length > 50
    ) {
        errors.state = "Enter a valid state.";
    }



    if (
        typeof data.pincode !== "string" ||
        !/^\d{6}$/.test(data.pincode.trim())
    ) {
        errors.pincode = "Enter a valid 6-digit PIN code.";
    }



if (
    data.landmark !== undefined &&
    data.landmark !== null &&
    data.landmark.trim() !== "" &&
    (
        typeof data.landmark !== "string" ||
        data.landmark.trim().length > 100 ||
        !/[A-Za-z]/.test(data.landmark.trim())
    )
) {
    errors.landmark = "Enter a valid landmark containing at least one letter.";
}


    const addressType = data.addressType === undefined
        ? "Home"
        : data.addressType;

    if (!["Home", "Work", "Other"].includes(addressType)) {
        errors.addressType = "Select a valid address type.";
    }



    if (
        data.isDefault !== undefined &&
        typeof data.isDefault !== "boolean"
    ) {
        errors.isDefault = "Invalid default address selection.";
    }



    if (Object.keys(errors).length > 0) {
        throw new ValidationError(errors);
    }
};





const validateId = (id) => {
    if (
        typeof id !== "string" ||
        !mongoose.Types.ObjectId.isValid(id)
    ) {
        throw new ValidationError({
            addressId: "Invalid address ID."
        });
    }
};


// GET USER ADDRESSES

const getUserAddresses = async (userId) => {
    const addresses = await Address.find({ userId })
        .sort({ isDefault: -1, createdAt: -1 });

    return addresses;
};




const addAddress = async (userId, data) => {

    // Validate the submitted address.
    validateAddress(data);


    const pincodeDetails = await validatePincodeState(
        data.pincode.trim(),
        data.state.trim()
    );

    const session = await mongoose.startSession();

    let address;

    try {
        await session.withTransaction(async () => {

            
            const addressCount = await Address.countDocuments({
                userId
            }).session(session);

            if (addressCount >= 10) {
                throw new ValidationError({
                    address: "You can save a maximum of 10 addresses."
                });
            }

            const shouldBeDefault =
                data.isDefault === true || addressCount === 0;


                if (shouldBeDefault) {
                await Address.updateMany(
                    { userId },
                    { $set: { isDefault: false } },
                    { session }
                );
            }


            address = new Address({
                userId,
                fullName: data.fullName.trim(),
                phone: data.phone.trim(),
                addressLine: data.addressLine.trim(),


                city: pincodeDetails.city,
                state: pincodeDetails.state,
                pincode: pincodeDetails.pincode,

                landmark: data.landmark?.trim() || null,

                addressType: data.addressType === undefined
                    ? "Home"
                    : data.addressType,

                isDefault: shouldBeDefault
            });


            await address.save({ session });
        });

        return address;

    } finally {

        await session.endSession();
    }
};


// UPDATE ADDRESS

const updateAddress = async (userId, addressId, data) => {


    validateId(addressId);
    validateAddress(data);


    const pincodeDetails = await validatePincodeState(
        data.pincode.trim(),
        data.state.trim()
    );

    const session = await mongoose.startSession();

    let updatedAddress;

    try {
        await session.withTransaction(async () => {


            const address = await Address.findOne({
                _id: addressId,
                userId
            }).session(session);

            if (!address) {
                throw new Error("ADDRESS_NOT_FOUND");
            }

            const shouldBeDefault =
                data.isDefault === true || address.isDefault === true;

            if (shouldBeDefault) {
                await Address.updateMany(
                    {
                        userId,
                        _id: { $ne: addressId }
                    },
                    {
                        $set: { isDefault: false }
                    },
                    { session }
                );
            }

            address.fullName = data.fullName.trim();
            address.phone = data.phone.trim();
            address.addressLine = data.addressLine.trim();

            address.city = pincodeDetails.city;
            address.state = pincodeDetails.state;
            address.pincode = pincodeDetails.pincode;

            address.landmark = data.landmark?.trim() || null;

            address.addressType = data.addressType === undefined
                ? "Home"
                : data.addressType;

            address.isDefault = shouldBeDefault;

            await address.save({ session });

            updatedAddress = address;
        });

        return updatedAddress;

    } finally {
        await session.endSession();
    }
};


// DELETE ADDRESS

const deleteAddress = async (userId, addressId) => {

    validateId(addressId);

    const session = await mongoose.startSession();

    let deletedAddress;

    try {
        await session.withTransaction(async () => {


            const address = await Address.findOne({
                _id: addressId,
                userId
            }).session(session);

            if (!address) {
                throw new Error("ADDRESS_NOT_FOUND");
            }


            const wasDefault = address.isDefault;

            await address.deleteOne({ session });


            if (wasDefault) {
                const nextAddress = await Address.findOne({
                    userId
                })
                    .sort({ createdAt: -1, _id: -1 })
                    .session(session);


                    if (nextAddress) {
                    nextAddress.isDefault = true;
                    await nextAddress.save({ session });
                }
            }

            deletedAddress = address;
        });

        return deletedAddress;

    } finally {

        await session.endSession();
    }
};



module.exports = {
    getUserAddresses,
    addAddress,
    updateAddress,
    deleteAddress
};
