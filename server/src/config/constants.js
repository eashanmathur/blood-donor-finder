const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const USER_ROLES = ["user", "hospital", "admin"];

const HOSPITAL_STATUSES = ["pending", "approved", "rejected"];

const SEX_OPTIONS = ["male", "female", "other"];

// Minimum days between whole-blood donations.
// Based on NBTC (India) guidance: 90 days for men, 120 for women.
// "other" uses the longer gap to stay on the safe side.
const DONATION_GAP_DAYS = {
  male: 90,
  female: 120,
  other: 120,
};

const URGENCY_LEVELS = ["critical", "urgent", "normal"];

const REQUEST_STATUSES = [
  "pending_verification",
  "verified",
  "rejected",
  "fulfilled",
  "cancelled",
];

const CITIES = [
  "ahmedabad",
  "bengaluru",
  "bhopal",
  "chandigarh",
  "chennai",
  "delhi",
  "hyderabad",
  "indore",
  "jaipur",
  "kolkata",
  "lucknow",
  "mumbai",
  "nagpur",
  "pune",
  "surat",
];

module.exports = {
  BLOOD_GROUPS,
  USER_ROLES,
  HOSPITAL_STATUSES,
  SEX_OPTIONS,
  DONATION_GAP_DAYS,
  URGENCY_LEVELS,
  REQUEST_STATUSES,
  CITIES,
};
