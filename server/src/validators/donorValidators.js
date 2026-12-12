const { body } = require("express-validator");
const { BLOOD_GROUPS, SEX_OPTIONS, CITIES } = require("../config/constants");

const lastDonationRule = body("lastDonationDate")
  .optional({ values: "null" })
  .isISO8601().withMessage("Enter a valid date").bail()
  .toDate()
  .custom((date) => date <= new Date())
  .withMessage("Last donation date cannot be in the future");

const createDonorRules = [
  body("bloodGroup")
    .isString().withMessage("Blood group must be text").bail()
    .isIn(BLOOD_GROUPS).withMessage("Choose a valid blood group"),
  body("sex")
    .isString().withMessage("Sex must be text").bail()
    .isIn(SEX_OPTIONS).withMessage("Choose male, female or other"),
  body("city")
    .isString().withMessage("City must be text").bail()
    .trim().toLowerCase()
    .isIn(CITIES).withMessage("Choose a supported city"),
  lastDonationRule,
];

const updateDonorRules = [
  body("isAvailable")
    .optional()
    .isBoolean({ strict: true }).withMessage("isAvailable must be true or false"),
  body("city")
    .optional()
    .isString().withMessage("City must be text").bail()
    .trim().toLowerCase()
    .isIn(CITIES).withMessage("Choose a supported city"),
  lastDonationRule,
];

module.exports = { createDonorRules, updateDonorRules };
