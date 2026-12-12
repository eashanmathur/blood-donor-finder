const {
  getCompatibleDonorGroups,
  getNextEligibleDate,
  isEligibleToDonate,
  buildEligibilityFilter,
} = require("../src/services/matchingService");

const DAY_MS = 24 * 60 * 60 * 1000;

// Fixed clock so no test depends on the real date.
const NOW = new Date("2026-06-15T12:00:00.000Z");

const daysBefore = (date, days) => new Date(date.getTime() - days * DAY_MS);
const daysAfter = (date, days) => new Date(date.getTime() + days * DAY_MS);

// Written out by hand (not imported) so a wrong table in the service is caught.
const EXPECTED_DONORS = {
  "O-": ["O-"],
  "O+": ["O-", "O+"],
  "A-": ["O-", "A-"],
  "A+": ["O-", "O+", "A-", "A+"],
  "B-": ["O-", "B-"],
  "B+": ["O-", "O+", "B-", "B+"],
  "AB-": ["O-", "A-", "B-", "AB-"],
  "AB+": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
};

const sorted = (list) => [...list].sort();

describe("getCompatibleDonorGroups", () => {
  test.each(Object.entries(EXPECTED_DONORS))(
    "%s can receive from exactly %j",
    (recipient, donors) => {
      expect(sorted(getCompatibleDonorGroups(recipient))).toEqual(
        sorted(donors)
      );
    }
  );

  test("covers all 8 recipient groups", () => {
    expect(Object.keys(EXPECTED_DONORS)).toHaveLength(8);
  });

  test("O- receives only from O-", () => {
    expect(getCompatibleDonorGroups("O-")).toEqual(["O-"]);
  });

  test("AB+ receives from all 8 groups", () => {
    const groups = getCompatibleDonorGroups("AB+");
    expect(groups).toHaveLength(8);
    expect(sorted(groups)).toEqual(
      sorted(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"])
    );
  });

  test("O- is accepted as a donor group by every recipient", () => {
    for (const recipient of Object.keys(EXPECTED_DONORS)) {
      expect(getCompatibleDonorGroups(recipient)).toContain("O-");
    }
  });

  describe("one-way rules", () => {
    test("A- does not receive from A+", () => {
      expect(getCompatibleDonorGroups("A-")).not.toContain("A+");
    });

    test("B- does not receive from B+", () => {
      expect(getCompatibleDonorGroups("B-")).not.toContain("B+");
    });

    test("AB- does not receive from AB+", () => {
      expect(getCompatibleDonorGroups("AB-")).not.toContain("AB+");
    });

    test("O- does not receive from O+", () => {
      expect(getCompatibleDonorGroups("O-")).not.toContain("O+");
    });

    test("A+ can receive from A- but A- cannot receive from A+", () => {
      expect(getCompatibleDonorGroups("A+")).toContain("A-");
      expect(getCompatibleDonorGroups("A-")).not.toContain("A+");
    });

    test("A and B groups do not receive from each other", () => {
      for (const recipient of ["A+", "A-"]) {
        expect(getCompatibleDonorGroups(recipient)).not.toContain("B+");
        expect(getCompatibleDonorGroups(recipient)).not.toContain("B-");
      }
      for (const recipient of ["B+", "B-"]) {
        expect(getCompatibleDonorGroups(recipient)).not.toContain("A+");
        expect(getCompatibleDonorGroups(recipient)).not.toContain("A-");
      }
    });

    test("an Rh-negative recipient never gets an Rh-positive donor", () => {
      for (const recipient of ["O-", "A-", "B-", "AB-"]) {
        const positives = getCompatibleDonorGroups(recipient).filter((group) =>
          group.endsWith("+")
        );
        expect(positives).toEqual([]);
      }
    });
  });

  describe("unknown blood group", () => {
    test.each([
      ["a made-up group", "C+"],
      ["lowercase", "a+"],
      ["missing sign", "A"],
      ["empty string", ""],
      ["undefined", undefined],
      ["null", null],
    ])("throws for %s", (_label, value) => {
      expect(() => getCompatibleDonorGroups(value)).toThrow(
        /Unknown blood group/
      );
    });

    test("names the bad value in the message", () => {
      expect(() => getCompatibleDonorGroups("Z+")).toThrow(
        "Unknown blood group: Z+"
      );
    });
  });
});

describe("getNextEligibleDate", () => {
  const last = new Date("2026-01-01T00:00:00.000Z");

  test("male donors wait 90 days", () => {
    const next = getNextEligibleDate({ sex: "male", lastDonationDate: last });
    expect(next).toEqual(daysAfter(last, 90));
  });

  test("female donors wait 120 days", () => {
    const next = getNextEligibleDate({ sex: "female", lastDonationDate: last });
    expect(next).toEqual(daysAfter(last, 120));
  });

  test("'other' donors wait 120 days", () => {
    const next = getNextEligibleDate({ sex: "other", lastDonationDate: last });
    expect(next).toEqual(daysAfter(last, 120));
  });

  test("a missing sex falls back to 120 days", () => {
    const next = getNextEligibleDate({ lastDonationDate: last });
    expect(next).toEqual(daysAfter(last, 120));
  });

  test("an unrecognised sex value falls back to 120 days", () => {
    const next = getNextEligibleDate({ sex: "unknown", lastDonationDate: last });
    expect(next).toEqual(daysAfter(last, 120));
  });

  test("returns null for a donor who never donated (null)", () => {
    expect(getNextEligibleDate({ sex: "male", lastDonationDate: null })).toBeNull();
  });

  test("returns null when lastDonationDate is undefined", () => {
    expect(getNextEligibleDate({ sex: "female" })).toBeNull();
  });

  test("returns a Date", () => {
    const next = getNextEligibleDate({ sex: "male", lastDonationDate: last });
    expect(next).toBeInstanceOf(Date);
  });

  test("accepts lastDonationDate as an ISO string", () => {
    const next = getNextEligibleDate({
      sex: "male",
      lastDonationDate: "2026-01-01T00:00:00.000Z",
    });
    expect(next).toEqual(daysAfter(last, 90));
  });

  test("does not modify the donor's lastDonationDate", () => {
    const donor = { sex: "male", lastDonationDate: new Date(last) };
    getNextEligibleDate(donor);
    expect(donor.lastDonationDate).toEqual(last);
  });
});

describe("isEligibleToDonate", () => {
  // A male donor whose 90-day gap ends exactly at NOW.
  const maleDonor = (lastDonationDate) => ({ sex: "male", lastDonationDate });
  const femaleDonor = (lastDonationDate) => ({
    sex: "female",
    lastDonationDate,
  });

  describe("male (90 days)", () => {
    test("is eligible exactly on the boundary", () => {
      expect(isEligibleToDonate(maleDonor(daysBefore(NOW, 90)), NOW)).toBe(true);
    });

    test("is not eligible one day before the boundary", () => {
      expect(isEligibleToDonate(maleDonor(daysBefore(NOW, 89)), NOW)).toBe(false);
    });

    test("is eligible one day after the boundary", () => {
      expect(isEligibleToDonate(maleDonor(daysBefore(NOW, 91)), NOW)).toBe(true);
    });

    test("is not eligible one millisecond before the boundary", () => {
      const last = new Date(daysBefore(NOW, 90).getTime() + 1);
      expect(isEligibleToDonate(maleDonor(last), NOW)).toBe(false);
    });
  });

  describe("female (120 days)", () => {
    test("is eligible exactly on the boundary", () => {
      expect(isEligibleToDonate(femaleDonor(daysBefore(NOW, 120)), NOW)).toBe(true);
    });

    test("is not eligible one day before the boundary", () => {
      expect(isEligibleToDonate(femaleDonor(daysBefore(NOW, 119)), NOW)).toBe(false);
    });

    test("is eligible one day after the boundary", () => {
      expect(isEligibleToDonate(femaleDonor(daysBefore(NOW, 121)), NOW)).toBe(true);
    });

    test("is still waiting at the male boundary of 90 days", () => {
      expect(isEligibleToDonate(femaleDonor(daysBefore(NOW, 90)), NOW)).toBe(false);
    });
  });

  describe("'other' and missing sex (120 days)", () => {
    test("'other' is not eligible one day before the boundary", () => {
      const donor = { sex: "other", lastDonationDate: daysBefore(NOW, 119) };
      expect(isEligibleToDonate(donor, NOW)).toBe(false);
    });

    test("'other' is eligible exactly on the boundary", () => {
      const donor = { sex: "other", lastDonationDate: daysBefore(NOW, 120) };
      expect(isEligibleToDonate(donor, NOW)).toBe(true);
    });

    test("a missing sex is not eligible one day before 120 days", () => {
      const donor = { lastDonationDate: daysBefore(NOW, 119) };
      expect(isEligibleToDonate(donor, NOW)).toBe(false);
    });

    test("a missing sex is eligible exactly at 120 days", () => {
      const donor = { lastDonationDate: daysBefore(NOW, 120) };
      expect(isEligibleToDonate(donor, NOW)).toBe(true);
    });
  });

  test("a donor who never donated is eligible", () => {
    expect(isEligibleToDonate({ sex: "male", lastDonationDate: null }, NOW)).toBe(true);
  });

  test("a donor who donated moments ago is not eligible", () => {
    expect(isEligibleToDonate(maleDonor(NOW), NOW)).toBe(false);
  });

  test("uses the supplied 'now', not the real clock", () => {
    const donor = maleDonor(new Date("2026-01-01T00:00:00.000Z"));
    const beforeGapEnds = new Date("2026-03-31T00:00:00.000Z"); // day 89
    const afterGapEnds = new Date("2026-04-02T00:00:00.000Z"); // day 91
    expect(isEligibleToDonate(donor, beforeGapEnds)).toBe(false);
    expect(isEligibleToDonate(donor, afterGapEnds)).toBe(true);
  });
});

describe("buildEligibilityFilter", () => {
  const filter = buildEligibilityFilter(NOW);
  const branchFor = (sex) => filter.$or.find((branch) => branch.sex === sex);

  test("returns a single $or", () => {
    expect(Object.keys(filter)).toEqual(["$or"]);
  });

  test("includes donors who never donated", () => {
    expect(filter.$or).toContainEqual({ lastDonationDate: null });
  });

  test("has one branch per sex plus the never-donated branch", () => {
    expect(filter.$or).toHaveLength(4);
    expect(filter.$or.filter((branch) => branch.sex).map((b) => b.sex).sort()).toEqual(
      ["female", "male", "other"]
    );
  });

  test("male cutoff is now minus 90 days", () => {
    expect(branchFor("male").lastDonationDate.$lte).toEqual(daysBefore(NOW, 90));
  });

  test("female cutoff is now minus 120 days", () => {
    expect(branchFor("female").lastDonationDate.$lte).toEqual(daysBefore(NOW, 120));
  });

  test("'other' cutoff is now minus 120 days", () => {
    expect(branchFor("other").lastDonationDate.$lte).toEqual(daysBefore(NOW, 120));
  });

  test("uses exact dates for a known 'now'", () => {
    expect(branchFor("male").lastDonationDate.$lte).toEqual(
      new Date("2026-03-17T12:00:00.000Z")
    );
    expect(branchFor("female").lastDonationDate.$lte).toEqual(
      new Date("2026-02-15T12:00:00.000Z")
    );
  });

  test("the cutoff moves with the supplied 'now'", () => {
    const later = new Date(NOW.getTime() + 10 * DAY_MS);
    const laterFilter = buildEligibilityFilter(later);
    const male = laterFilter.$or.find((branch) => branch.sex === "male");
    expect(male.lastDonationDate.$lte).toEqual(daysBefore(later, 90));
  });

  test("does not modify the 'now' date passed in", () => {
    const now = new Date(NOW);
    buildEligibilityFilter(now);
    expect(now).toEqual(NOW);
  });

  test("agrees with isEligibleToDonate at the male boundary", () => {
    const cutoff = branchFor("male").lastDonationDate.$lte;
    expect(isEligibleToDonate({ sex: "male", lastDonationDate: cutoff }, NOW)).toBe(true);
    const justAfter = new Date(cutoff.getTime() + 1);
    expect(isEligibleToDonate({ sex: "male", lastDonationDate: justAfter }, NOW)).toBe(false);
  });
});
const { getRecipientGroupsFor } = require("../src/services/matchingService");

describe("getRecipientGroupsFor", () => {
  test("O- can give to all 8 groups", () => {
    expect(getRecipientGroupsFor("O-").sort()).toEqual(
      ["A+", "A-", "AB+", "AB-", "B+", "B-", "O+", "O-"].sort()
    );
  });
  test("AB+ can give only to AB+", () => {
    expect(getRecipientGroupsFor("AB+")).toEqual(["AB+"]);
  });
  test("A- can give to A-, A+, AB- and AB+", () => {
    expect(getRecipientGroupsFor("A-").sort()).toEqual(["A+", "A-", "AB+", "AB-"].sort());
  });
});
