const BADGES = [
  { count: 1, name: "First Drop" },
  { count: 3, name: "Lifesaver" },
  { count: 5, name: "Hero" },
  { count: 10, name: "Legend" },
];

function getBadges(donationCount) {
  return BADGES.filter((badge) => donationCount >= badge.count).map((badge) => badge.name);
}

module.exports = { getBadges };
