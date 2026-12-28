const express = require("express");
const {
  createBookingWithPayment,
  verifyPayment,
  payRemainingAmount,
  verifyRemainingPayment,
  createConsultationPayment,
  verifyConsultationPayment,
} = require("../controllers/paymentController");
const { Auth, userOnly, optionalUserAuth } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/create-booking", optionalUserAuth, createBookingWithPayment);  // Step 1: Booking + Razorpay order (App & Direct Website)
router.post("/verify", optionalUserAuth, verifyPayment);                     // Step 2: 25% payment verify
router.post("/remaining/:bookingId", Auth, userOnly, payRemainingAmount);  // Step 3: 75% payment order
router.post("/verify-remaining", Auth, userOnly, verifyRemainingPayment);  // Step 4: 75% payment verify
router.post("/consultation", Auth, userOnly, createConsultationPayment);    // Consultation payment order
router.post("/verify-consultation", Auth, userOnly, verifyConsultationPayment); // Consultation payment verify

module.exports = router;
