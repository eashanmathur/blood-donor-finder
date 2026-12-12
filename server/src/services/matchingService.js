const Donor = require("../models/Donor");
const { DONATION_GAP_DAYS } = require("../config/constants");

// Which donor blood groups each recipient group can safely receive (red cells).
const COMPATIBLE_DONORS = {
  "O-": ["O-"],
  "O+": ["O-", "O+"],
  "A-": ["O-", "A-"],
  "A+": ["O-", "O+", "A-", "A+"],
  "B-": ["O-", "B-"],
  "B+": ["O-", "O+", "B-", "B+"],
  "AB-": ["O-", "A-", "B-", "AB-"],
  "AB+": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
};

const DAY_MS = 24 * 60 * 60 * 1000;
const LONGEST_GAP = Math.max(...Object.values(DONATION_GAP_DAYS));

function getCompatibleDonorGroups(recipientGroup) {
  const groups = COMPATIBLE_DONORS[recipientGroup];
  if (!groups) {
    throw new Error(`Unknown blood group: ${recipientGroup}`);
  }
  return groups;
}

function getNextEligibleDate(donor) {
  if (!donor.lastDonationDate) {
    return null;
  }
  const gapDays = DONATION_GAP_DAYS[donor.sex] ?? LONGEST_GAP;
  const last = new Date(donor.lastDonationDate).getTime();
  return new Date(last + gapDays * DAY_MS);
}

function isEligibleToDonate(donor, now = new Date()) {
  const nextDate = getNextEligibleDate(donor);
  return nextDate === null || nextDate <= now;
}

function buildEligibilityFilter(now = new Date()) {
  const bySex = Object.entries(DONATION_GAP_DAYS).map(([sex, gapDays]) => ({
    sex,
    lastDonationDate: { $lte: new Date(now.getTime() - gapDays * DAY_MS) },
  }));

  return { $or: [{ lastDonationDate: null }, ...bySex] };
}

function findMatchingDonors(request, now = new Date()) {
  return Donor.find({
    bloodGroup: { $in: getCompatibleDonorGroups(request.bloodGroup) },
    city: request.city,
    isAvailable: true,
    ...buildEligibilityFilter(now),
  });
}

function getRecipientGroupsFor(donorGroup) {
  return Object.keys(COMPATIBLE_DONORS).filter((recipient) =>
    COMPATIBLE_DONORS[recipient].includes(donorGroup)
  );
}

module.exports = {
  COMPATIBLE_DONORS,
  getCompatibleDonorGroups,
  getRecipientGroupsFor,
  getNextEligibleDate,
  isEligibleToDonate,
  buildEligibilityFilter,
  findMatchingDonors,
};
