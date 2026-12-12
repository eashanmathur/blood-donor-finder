const User = require("../models/User");
const AppError = require("../utils/AppError");
const { HOSPITAL_STATUSES } = require("../config/constants");

async function listHospitals(req, res) {
  const status = req.query.status || "pending";
  if (!HOSPITAL_STATUSES.includes(status)) {
    throw new AppError("Status must be pending, approved or rejected", 400);
  }
  const hospitals = await User.find({ role: "hospital", hospitalStatus: status }).sort({
    createdAt: 1,
  });
  res.json({ hospitals });
}

async function setHospitalStatus(req, res, status) {
  const hospital = await User.findOne({ _id: req.params.id, role: "hospital" });
  if (!hospital) {
    throw new AppError("Hospital not found", 404);
  }
  hospital.hospitalStatus = status;
  await hospital.save();
  res.json({ hospital });
}

function approveHospital(req, res) {
  return setHospitalStatus(req, res, "approved");
}

function rejectHospital(req, res) {
  return setHospitalStatus(req, res, "rejected");
}

module.exports = { listHospitals, approveHospital, rejectHospital };
