const User = require("../models/User");
const AppError = require("../utils/AppError");
const { signToken } = require("../utils/token");

async function register(req, res) {
  const { name, email, password, phone, city, accountType, registrationNumber } =
    req.body;

  const userData = { name, email, password, phone, city };

  if (accountType === "hospital") {
    userData.role = "hospital";
    userData.registrationNumber = registrationNumber;
  }

  const user = await User.create(userData);
  const token = signToken(user);

  res.status(201).json({ token, user });
}

async function login(req, res) {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select("+password");

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError("Email or password is incorrect", 401);
  }

  const token = signToken(user);
  res.json({ token, user });
}

async function getMe(req, res) {
  res.json({ user: req.user });
}

module.exports = { register, login, getMe };
