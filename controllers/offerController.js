const Offer = require("../models/Offer");
const Booking = require("../models/Booking");

// Admin - Offer banao
const createOffer = async (req, res) => {
  try {
    const { title, code, description, discountType, discountValue, applicableTo, pujas, minAmount, priority, startDate, endDate } = req.body;

    if (!title || !discountType || !discountValue || !startDate || !endDate) {
      return res.status(400).json({ message: "title, discountType, discountValue, startDate, endDate required hain", success: false });
    }

    if (applicableTo === "specific" && (!pujas || pujas.length === 0)) {
      return res.status(400).json({ message: "Specific offer ke liye kam se kam ek puja select karo", success: false });
    }

    const offer = await Offer.create({
      title,
      code: code ? code.trim().toUpperCase() : undefined,
      description: description || "",
      discountType,
      discountValue,
      applicableTo: applicableTo || "all",
      pujas: applicableTo === "specific" ? pujas : [],
      minAmount: minAmount || 0,
      priority: priority || 0,
      startDate,
      endDate,
    });

    res.status(201).json({ success: true, message: "Offer created successfully", offer });
  } catch (error) {
    res.status(500).json({ message: error.message, success: false });
  }
};

// Public - Saare active offers dekho
const getAllOffers = async (req, res) => {
  try {
    const now = new Date();
    const offers = await Offer.find({
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now },
    })
      .populate("pujas", "pujaName pujaType image")
      .sort({ priority: -1, createdAt: -1 });

    res.status(200).json({ success: true, count: offers.length, offers });
  } catch (error) {
    res.status(500).json({ message: error.message, success: false });
  }
};

// Admin - Saare offers (inactive bhi)
const getAllOffersAdmin = async (req, res) => {
  try {
    const offers = await Offer.find()
      .populate("pujas", "pujaName pujaType image")
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: offers.length, offers });
  } catch (error) {
    res.status(500).json({ message: error.message, success: false });
  }
};

// Public - Kisi specific puja ke liye best offer priority se select karo
const getOffersByPuja = async (req, res) => {
  try {
    const { pujaId } = req.params;
    const now = new Date();

    const offers = await Offer.find({
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now },
      $or: [
        { applicableTo: "all" },
        { applicableTo: "specific", pujas: pujaId },
      ],
    });

    if (offers.length === 0) {
      return res.status(200).json({ success: true, bestOffer: null });
    }

    // Jo offer ki priority zyada ho woh lagega
    const bestOffer = offers.reduce((best, curr) =>
      curr.priority > best.priority ? curr : best
    );

    res.status(200).json({ success: true, bestOffer });
  } catch (error) {
    res.status(500).json({ message: error.message, success: false });
  }
};

// User - Validate and Apply Offer for a Puja booking (One-time use per user)
const applyOffer = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const { offerId, code, pujaId, amount } = req.body;

    if (!pujaId || !amount) {
      return res.status(400).json({ success: false, message: "pujaId aur amount zaroori hain" });
    }

    const now = new Date();
    let query = {
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now },
    };

    if (offerId) {
      query._id = offerId;
    } else if (code) {
      query.code = code.trim().toUpperCase();
    } else {
      return res.status(400).json({ success: false, message: "offerId ya coupon code provide karein" });
    }

    const offer = await Offer.findOne(query);
    if (!offer) {
      return res.status(404).json({ success: false, message: "ऑफर अमान्य या समाप्त हो चुका है।" });
    }

    // 1. Ek user ek baar hi offer apply kar sakta hai (Check previous bookings)
    const existingUsage = await Booking.findOne({
      user: userId,
      offer: offer._id,
      status: { $ne: "Cancelled" },
    });

    if (existingUsage) {
      return res.status(400).json({
        success: false,
        message: "आप इस ऑफर का पहले ही उपयोग कर चुके हैं। यह ऑफर केवल एक बार मान्य है।",
      });
    }

    // 2. Check if applicable to this puja
    if (offer.applicableTo === "specific") {
      const match = offer.pujas.some((p) => p.toString() === pujaId.toString());
      if (!match) {
        return res.status(400).json({
          success: false,
          message: "यह ऑफर इस चुनी हुई पूजा पर लागू नहीं है।",
        });
      }
    }

    // 3. Check minAmount
    const totalAmount = Number(amount);
    if (totalAmount < (offer.minAmount || 0)) {
      return res.status(400).json({
        success: false,
        message: `यह ऑफर न्यूनतम ₹${offer.minAmount} की बुकिंग पर ही मान्य है।`,
      });
    }

    // 4. Calculate discount
    let discountAmount = 0;
    if (offer.discountType === "percentage") {
      discountAmount = Math.round((totalAmount * offer.discountValue) / 100);
    } else {
      discountAmount = offer.discountValue;
    }
    discountAmount = Math.min(discountAmount, totalAmount);
    const finalAmount = totalAmount - discountAmount;

    res.status(200).json({
      success: true,
      message: "ऑफर सफलतापूर्वक लागू हो गया!",
      offer: {
        _id: offer._id,
        title: offer.title,
        code: offer.code,
        discountType: offer.discountType,
        discountValue: offer.discountValue,
        discountAmount,
        originalAmount: totalAmount,
        finalAmount,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin - Offer update karo
const updateOffer = async (req, res) => {
  try {
    const offer = await Offer.findById(req.params.id);
    if (!offer) return res.status(404).json({ message: "Offer not found", success: false });

    const fields = ["title", "code", "description", "discountType", "discountValue", "applicableTo", "pujas", "minAmount", "priority", "startDate", "endDate"];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) {
        if (f === "code" && req.body[f]) {
          offer[f] = req.body[f].trim().toUpperCase();
        } else {
          offer[f] = req.body[f];
        }
      }
    });

    await offer.save();
    res.status(200).json({ success: true, message: "Offer updated successfully", offer });
  } catch (error) {
    res.status(500).json({ message: error.message, success: false });
  }
};

// Admin - Offer Active/Inactive toggle
const toggleOffer = async (req, res) => {
  try {
    const offer = await Offer.findById(req.params.id);
    if (!offer) return res.status(404).json({ message: "Offer not found", success: false });

    offer.isActive = !offer.isActive;
    await offer.save();
    res.status(200).json({ success: true, message: `Offer ${offer.isActive ? "activated" : "deactivated"}`, isActive: offer.isActive });
  } catch (error) {
    res.status(500).json({ message: error.message, success: false });
  }
};

// Admin - Offer delete karo
const deleteOffer = async (req, res) => {
  try {
    const offer = await Offer.findById(req.params.id);
    if (!offer) return res.status(404).json({ message: "Offer not found", success: false });

    await offer.deleteOne();
    res.status(200).json({ success: true, message: "Offer deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message, success: false });
  }
};

module.exports = {
  createOffer,
  getAllOffers,
  getAllOffersAdmin,
  getOffersByPuja,
  applyOffer,
  updateOffer,
  toggleOffer,
  deleteOffer,
};
