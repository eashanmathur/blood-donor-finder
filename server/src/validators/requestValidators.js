const { body } = require("express-validator");
const { BLOOD_GROUPS, URGENCY_LEVELS } = require("../config/constants");

function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

const createRequestRules = [
  body("hospitalId").isMongoId().withMessage("Choose a hospital"),
  body("patientName")
    .isString().withMessage("Patient name must be text").bail()
    .trim()
    .isLength({ min: 2, max: 80 }).withMessage("Patient name must be 2 to 80 characters"),
  body("bloodGroup")
    .isString().withMessage("Blood group must be text").bail()
    .isIn(BLOOD_GROUPS).withMessage("Choose a valid blood group"),
  body("unitsNeeded")
    .isInt({ min: 1, max: 10 }).withMessage("Units must be a whole number from 1 to 10")
    .toInt(),
  body("urgency")
    .optional()
    .isIn(URGENCY_LEVELS).withMessage("Urgency must be critical, urgent or normal"),
  body("neededBy")
    .optional({ values: "falsy" })
    .isISO8601().withMessage("Enter a valid date").bail()
    .toDate()
    .custom((date) => date >= startOfToday())
    .withMessage("Needed-by date cannot be in the past"),
  body("notes")
    .optional()
    .isString().withMessage("Notes must be text").bail()
    .trim()
    .isLength({ max: 500 }).withMessage("Notes can be at most 500 characters"),
];

const rejectRules = [
  body("reason")
    .isString().withMessage("Give a reason").bail()
    .trim()
    .isLength({ min: 3, max: 300 }).withMessage("Reason must be 3 to 300 characters"),
];

const fulfillRules = [
  body("donorIds").optional().isArray().withMessage("donorIds must be a list"),
  body("donorIds.*").isMongoId().withMessage("Each donor ID must be valid"),
];

module.exports = { createRequestRules, rejectRules, fulfillRules };
