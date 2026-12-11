const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AppError = require("../utils/AppError");

async function protect(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    throw new AppError("Please log in to continue", 401);
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new AppError("Your session is invalid or has expired. Please log in again", 401);
  }

  const user = await User.findById(payload.id);
  if (!user) {
    throw new AppError("This account no longer exists", 401);
  }

  req.user = user;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new AppError("You do not have permission to do this", 403);
    }
    next();
  };
}

function requireApprovedHospital(req, res, next) {
  if (req.user.role !== "hospital" || req.user.hospitalStatus !== "approved") {
    throw new AppError("Only approved hospitals can do this", 403);
  }
  next();
}

function requireApprovedHospital(req, res, next) {
  if (req.user.role !== "hospital" || req.user.hospitalStatus !== "approved") {
    throw new AppError("Only approved hospitals can do this", 403);
  }
  next();
}

module.exports = { protect, requireRole, requireApprovedHospital };