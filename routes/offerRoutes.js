const express = require("express");
const offerController = require("../controllers/offerController");


const {isAdminAuthenticated} = require("../middleware/adminMiddleware");

const router = express.Router();

// create offer
router.post("/", isAdminAuthenticated , offerController.createOffer);

// get offers
router.get("/" , isAdminAuthenticated , offerController.getOffers);



// get offer by id

router.get("/:offerId" , isAdminAuthenticated , offerController.getOfferById);


//update offer

router.patch("/:offerId", isAdminAuthenticated , offerController.updateOffer);


// change status 

router.patch("/:offerId/status", isAdminAuthenticated, offerController.changeOfferStatus);

module.exports = router;
