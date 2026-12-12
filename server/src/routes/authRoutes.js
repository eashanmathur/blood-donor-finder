const express = require("express");
const { register, login, getMe } = require("../controllers/authController");
const { registerRules, loginRules } = require("../validators/authValidators");
const validate = require("../middleware/validate");
const { protect } = require("../middleware/auth");

const { rateLimit } = require("express-rate-limit");

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
  message: { message: "Too many attempts. Please try again in 15 minutes." },
});

const router = express.Router();

router.post("/register", authLimiter, registerRules, validate, register);
router.post("/login", authLimiter, loginRules, validate, login);
router.get("/me", protect, getMe);

module.exports = router;
