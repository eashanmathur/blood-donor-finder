const express = require("express");
const { createProfile, getProfile, updateProfile } = require("../controllers/donorController");
const { createDonorRules, updateDonorRules } = require("../validators/donorValidators");
const validate = require("../middleware/validate");
const { protect, requireRole } = require("../middleware/auth");

const router = express.Router();

router.use(protect);

router.post("/me", requireRole("user"), createDonorRules, validate, createProfile);
router.get("/me", getProfile);
router.patch("/me", updateDonorRules, validate, updateProfile);

module.exports = router;
