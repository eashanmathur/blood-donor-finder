const express = require("express");
const controller = require("../controllers/requestController");
const {
  createRequestRules,
  rejectRules,
  fulfillRules,
} = require("../validators/requestValidators");
const validate = require("../middleware/validate");
const { protect, requireRole, requireApprovedHospital } = require("../middleware/auth");

const router = express.Router();

router.use(protect);

router.get("/hospitals", controller.listHospitals);
router.get("/mine", controller.listMyRequests);
router.get("/feed", controller.donorFeed);
router.get("/queue", requireApprovedHospital, controller.hospitalQueue);
router.post("/", requireRole("user"), createRequestRules, validate, controller.createRequest);

router.get("/:id", controller.getRequest);
router.get("/:id/matches", controller.getMatches);
router.post("/:id/respond", controller.respondToRequest);
router.patch("/:id/verify", requireApprovedHospital, controller.verifyRequest);
router.patch("/:id/reject", requireApprovedHospital, rejectRules, validate, controller.rejectRequest);
router.patch("/:id/fulfill", requireApprovedHospital, fulfillRules, validate, controller.fulfillRequest);
router.patch("/:id/cancel", controller.cancelRequest);

module.exports = router;
