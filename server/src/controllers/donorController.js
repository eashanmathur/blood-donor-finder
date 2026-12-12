const Donor = require("../models/Donor");
const AppError = require("../utils/AppError");
const { getBadges } = require("../utils/badges");
const { getNextEligibleDate, isEligibleToDonate } = require("../services/matchingService");

function formatDonor(donor) {
  const donationCount = donor.donations.length;
  return {
    ...donor.toJSON(),
    donationCount,
    badges: getBadges(donationCount),
    nextEligibleDate: getNextEligibleDate(donor),
    isEligible: isEligibleToDonate(donor),
  };
}

async function createProfile(req, res) {
  const existing = await Donor.exists({ user: req.user._id });
  if (existing) {
    throw new AppError("You already have a donor profile", 409);
  }

  const { bloodGroup, sex, city, lastDonationDate } = req.body;
  const donor = await Donor.create({
    user: req.user._id,
    bloodGroup,
    sex,
    city,
    lastDonationDate,
  });

  res.status(201).json({ donor: formatDonor(donor) });
}

async function getProfile(req, res) {
  const donor = await Donor.findOne({ user: req.user._id });
  if (!donor) {
    throw new AppError("You do not have a donor profile yet", 404);
  }
  res.json({ donor: formatDonor(donor) });
}

async function updateProfile(req, res) {
  const donor = await Donor.findOne({ user: req.user._id });
  if (!donor) {
    throw new AppError("You do not have a donor profile yet", 404);
  }

  for (const field of ["isAvailable", "city", "lastDonationDate"]) {
    if (req.body[field] !== undefined) {
      donor[field] = req.body[field];
    }
  }

  await donor.save();
  res.json({ donor: formatDonor(donor) });
}

module.exports = { createProfile, getProfile, updateProfile };
