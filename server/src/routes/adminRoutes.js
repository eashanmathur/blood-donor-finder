const express = require("express");
const { listHospitals, approveHospital, rejectHospital } = require("../controllers/adminController");
const { protect, requireRole } = require("../middleware/auth");

const router = express.Router();

router.use(protect, requireRole("admin"));

router.get("/hospitals", listHospitals);
router.patch("/hospitals/:id/approve", approveHospital);
router.patch("/hospitals/:id/reject", rejectHospital);

module.exports = router;
