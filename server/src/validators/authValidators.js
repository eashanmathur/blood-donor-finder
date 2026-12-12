const { body } = require("express-validator");
const { CITIES } = require("../config/constants");

const registerRules = [
  body("name")
    .isString().withMessage("Name must be text").bail()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage("Name must be 2 to 80 characters"),
  body("email")
    .isString().withMessage("Email must be text").bail()
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage("Enter a valid email"),
  body("password")
    .isString().withMessage("Password must be text").bail()
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters")
    .bail()
    .isByteLength({ max: 72 })
    .withMessage("Password is too long"),
  body("phone")
    .isString().withMessage("Phone must be text").bail()
    .trim()
    .matches(/^[6-9]\d{9}$/)
    .withMessage("Enter a valid 10-digit Indian mobile number"),
  body("city")
    .isString().withMessage("City must be text").bail()
    .trim()
    .toLowerCase()
    .isIn(CITIES)
    .withMessage("Choose a supported city"),
  body("accountType")
    .optional()
    .isIn(["user", "hospital"])
    .withMessage("Account type must be user or hospital"),
  body("registrationNumber")
    .if(body("accountType").equals("hospital"))
    .isString().withMessage("Registration number must be text").bail()
    .trim()
    .notEmpty()
    .withMessage("Hospitals must give a registration number"),
];

const loginRules = [
  body("email")
    .isString().withMessage("Email must be text").bail()
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage("Enter a valid email"),
  body("password")
    .isString().withMessage("Password must be text").bail()
    .notEmpty()
    .withMessage("Password is required"),
];

module.exports = { registerRules, loginRules };
