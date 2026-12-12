const { validationResult } = require("express-validator");

function validate(req, res, next) {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  const errors = {};
  for (const error of result.array()) {
    if (!errors[error.path]) {
      errors[error.path] = error.msg;
    }
  }

  res.status(400).json({ message: "Validation failed", errors });
}

module.exports = validate;
