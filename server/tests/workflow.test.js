// Must be set before ../src/app is loaded: the auth code reads it on every request.
process.env.JWT_SECRET = "integration-test-secret-0123456789-abcdefghijklmnop";

const mongoose = require("mongoose");
const supertest = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");

const app = require("../src/app");
const User = require("../src/models/User");
const Donor = require("../src/models/Donor");
const BloodRequest = require("../src/models/BloodRequest");

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (days) => new Date(Date.now() - days * DAY_MS).toISOString();
const daysFromNow = (days) => new Date(Date.now() + days * DAY_MS).toISOString();

const ADMIN = { email: "admin@example.com", password: "admin-password-123" };

let mongod;
let adminToken;
let counter = 0;

// ---------------------------------------------------------------- helpers

function call(method, path, token, body) {
  let req = supertest(app)[method](path);
  if (token) {
    req = req.set("Authorization", `Bearer ${token}`);
  }
  return body === undefined ? req : req.send(body);
}

async function register(overrides = {}) {
  counter += 1;
  const body = {
    name: `Person ${counter}`,
    email: `person${counter}@example.com`,
    password: "password-123",
    phone: `98765${String(counter).padStart(5, "0")}`,
    city: "jaipur",
    ...overrides,
  };
  const res = await call("post", "/api/auth/register", null, body);
  expect(res.status).toBe(201);
  return { token: res.body.token, user: res.body.user, phone: body.phone };
}

// A hospital account; approved by the admin unless told otherwise.
async function createHospital({ approve = true, city = "jaipur" } = {}) {
  const hospital = await register({
    name: `Hospital ${counter + 1}`,
    city,
    accountType: "hospital",
    registrationNumber: `REG-${counter + 1}`,
  });
  if (approve) {
    const res = await call(
      "patch",
      `/api/admin/hospitals/${hospital.user._id}/approve`,
      adminToken
    );
    expect(res.status).toBe(200);
  }
  return hospital;
}

// A normal user with a donor profile.
async function createDonor({
  bloodGroup = "O-",
  sex = "male",
  city = "jaipur",
  lastDonationDate,
} = {}) {
  const account = await register({ city });
  const body = { bloodGroup, sex, city };
  if (lastDonationDate) {
    body.lastDonationDate = lastDonationDate;
  }
  const res = await call("post", "/api/donors/me", account.token, body);
  expect(res.status).toBe(201);
  return { ...account, donor: res.body.donor };
}

function postRequest(token, hospitalId, overrides = {}) {
  return call("post", "/api/requests", token, {
    hospitalId,
    patientName: "Asha Verma",
    bloodGroup: "A+",
    unitsNeeded: 2,
    urgency: "urgent",
    neededBy: daysFromNow(2),
    ...overrides,
  });
}

async function createRequest(token, hospitalId, overrides = {}) {
  const res = await postRequest(token, hospitalId, overrides);
  expect(res.status).toBe(201);
  return res.body.request;
}

async function createVerifiedRequest(requester, hospital, overrides = {}) {
  const created = await createRequest(requester.token, hospital.user._id, overrides);
  const res = await call("patch", `/api/requests/${created._id}/verify`, hospital.token);
  expect(res.status).toBe(200);
  return created;
}

// -------------------------------------------------------- setup / teardown

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  // unique indexes only exist once they are built
  await Promise.all([
    User.syncIndexes(),
    Donor.syncIndexes(),
    BloodRequest.syncIndexes(),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Donor.deleteMany({}),
    BloodRequest.deleteMany({}),
  ]);

  // There is no admin signup route, so the admin is created directly.
  await User.create({
    name: "Site Admin",
    email: ADMIN.email,
    password: ADMIN.password,
    phone: "9000000000",
    city: "delhi",
    role: "admin",
  });
  const res = await call("post", "/api/auth/login", null, ADMIN);
  expect(res.status).toBe(200);
  adminToken = res.body.token;
});

// ------------------------------------------------------------ 1. happy path

describe("full workflow", () => {
  test("request goes from creation to a fulfilled donation", async () => {
    // register a requester, a hospital and an O- male donor in jaipur
    const requester = await register();
    const hospital = await register({
      name: "City Hospital",
      accountType: "hospital",
      registrationNumber: "REG-100",
    });
    expect(hospital.user.role).toBe("hospital");
    expect(hospital.user.hospitalStatus).toBe("pending");

    const donor = await createDonor({ bloodGroup: "O-", sex: "male", city: "jaipur" });

    // admin approves the hospital
    const pending = await call("get", "/api/admin/hospitals", adminToken);
    expect(pending.status).toBe(200);
    expect(pending.body.hospitals.map((h) => h._id)).toContain(hospital.user._id);

    const approved = await call(
      "patch",
      `/api/admin/hospitals/${hospital.user._id}/approve`,
      adminToken
    );
    expect(approved.status).toBe(200);
    expect(approved.body.hospital.hospitalStatus).toBe("approved");

    // requester lists hospitals and creates an A+ request
    const hospitals = await call("get", "/api/requests/hospitals", requester.token);
    expect(hospitals.status).toBe(200);
    expect(hospitals.body.hospitals.map((h) => h._id)).toContain(hospital.user._id);

    const created = await postRequest(requester.token, hospital.user._id, {
      bloodGroup: "A+",
    });
    expect(created.status).toBe(201);
    const requestId = created.body.request._id;
    expect(created.body.request.status).toBe("pending_verification");
    expect(created.body.request.city).toBe("jaipur");

    // the donor feed is empty before verification
    const feedBefore = await call("get", "/api/requests/feed", donor.token);
    expect(feedBefore.status).toBe(200);
    expect(feedBefore.body.requests).toEqual([]);

    // hospital verifies
    const verified = await call("patch", `/api/requests/${requestId}/verify`, hospital.token);
    expect(verified.status).toBe(200);
    expect(verified.body.request.status).toBe("verified");

    // the feed now shows the request
    const feedAfter = await call("get", "/api/requests/feed", donor.token);
    expect(feedAfter.status).toBe(200);
    expect(feedAfter.body.requests).toHaveLength(1);
    expect(feedAfter.body.requests[0]._id).toBe(requestId);
    expect(feedAfter.body.requests[0].hasResponded).toBe(false);

    // donor responds; responding again is a conflict
    const responded = await call("post", `/api/requests/${requestId}/respond`, donor.token);
    expect(responded.status).toBe(201);

    const again = await call("post", `/api/requests/${requestId}/respond`, donor.token);
    expect(again.status).toBe(409);

    // the requester can see the donor's phone number
    const detail = await call("get", `/api/requests/${requestId}`, requester.token);
    expect(detail.status).toBe(200);
    expect(detail.body.request.responders).toHaveLength(1);
    expect(detail.body.request.responders[0].donor.user.phone).toBe(donor.phone);

    // hospital fulfills with that donor's ID
    const fulfilled = await call("patch", `/api/requests/${requestId}/fulfill`, hospital.token, {
      donorIds: [donor.donor._id],
    });
    expect(fulfilled.status).toBe(200);
    expect(fulfilled.body.request.status).toBe("fulfilled");
    expect(fulfilled.body.request.confirmedDonors).toEqual([donor.donor._id]);

    // the donation is recorded on the donor profile
    const profile = await call("get", "/api/donors/me", donor.token);
    expect(profile.status).toBe(200);
    expect(profile.body.donor.donationCount).toBe(1);
    expect(profile.body.donor.badges).toEqual(["First Drop"]);
    expect(profile.body.donor.isEligible).toBe(false);
  });
});

// ------------------------------------------------------------ 2. permissions

describe("permissions", () => {
  test("requests without a token get 401", async () => {
    const anyId = new mongoose.Types.ObjectId().toString();

    for (const [method, path] of [
      ["get", "/api/requests/mine"],
      ["get", "/api/requests/feed"],
      ["post", "/api/requests"],
      ["patch", `/api/requests/${anyId}/verify`],
      ["get", "/api/donors/me"],
      ["get", "/api/admin/hospitals"],
    ]) {
      const res = await call(method, path, null);
      expect([method, path, res.status]).toEqual([method, path, 401]);
    }
  });

  test("a garbage token gets 401", async () => {
    const res = await call("get", "/api/requests/mine", "not.a.real-token");
    expect(res.status).toBe(401);
  });

  test("a pending hospital cannot verify a request", async () => {
    const approvedHospital = await createHospital();
    const pendingHospital = await createHospital({ approve: false });
    const requester = await register();
    const created = await createRequest(requester.token, approvedHospital.user._id);

    const res = await call(
      "patch",
      `/api/requests/${created._id}/verify`,
      pendingHospital.token
    );
    expect(res.status).toBe(403);

    const stored = await BloodRequest.findById(created._id);
    expect(stored.status).toBe("pending_verification");
  });

  test("the requester cannot verify their own request", async () => {
    const hospital = await createHospital();
    const requester = await register();
    const created = await createRequest(requester.token, hospital.user._id);

    const res = await call("patch", `/api/requests/${created._id}/verify`, requester.token);
    expect(res.status).toBe(403);
  });

  test("a second approved hospital cannot verify another hospital's request", async () => {
    const hospitalA = await createHospital();
    const hospitalB = await createHospital();
    const requester = await register();
    const created = await createRequest(requester.token, hospitalA.user._id);

    const res = await call("patch", `/api/requests/${created._id}/verify`, hospitalB.token);
    expect(res.status).toBe(403);

    const stored = await BloodRequest.findById(created._id);
    expect(stored.status).toBe("pending_verification");
  });

  test("a normal user cannot call the admin routes", async () => {
    const user = await register();
    const hospital = await createHospital({ approve: false });

    const list = await call("get", "/api/admin/hospitals", user.token);
    expect(list.status).toBe(403);

    const approve = await call(
      "patch",
      `/api/admin/hospitals/${hospital.user._id}/approve`,
      user.token
    );
    expect(approve.status).toBe(403);
  });

  test('signing up with "role":"admin" still creates a normal user', async () => {
    const attacker = await register({ role: "admin", hospitalStatus: "approved" });

    expect(attacker.user.role).toBe("user");
    expect(attacker.user.hospitalStatus).toBeUndefined();

    const stored = await User.findById(attacker.user._id);
    expect(stored.role).toBe("user");

    const res = await call("get", "/api/admin/hospitals", attacker.token);
    expect(res.status).toBe(403);
  });
});

// --------------------------------------------------------------- 3. matching

describe("matching", () => {
  let hospital;
  let requester;

  beforeEach(async () => {
    hospital = await createHospital();
    requester = await register();
  });

  test("an A+ donor does not see an O- request and cannot respond to it", async () => {
    const request = await createVerifiedRequest(requester, hospital, { bloodGroup: "O-" });
    const donor = await createDonor({ bloodGroup: "A+", sex: "male" });

    const feed = await call("get", "/api/requests/feed", donor.token);
    expect(feed.status).toBe(200);
    expect(feed.body.requests).toEqual([]);

    const res = await call("post", `/api/requests/${request._id}/respond`, donor.token);
    expect(res.status).toBe(400);
  });

  test("a male donor who donated 30 days ago cannot respond", async () => {
    const request = await createVerifiedRequest(requester, hospital, { bloodGroup: "A+" });
    const donor = await createDonor({
      bloodGroup: "O-",
      sex: "male",
      lastDonationDate: daysAgo(30),
    });

    const feed = await call("get", "/api/requests/feed", donor.token);
    expect(feed.body.isEligible).toBe(false);

    const res = await call("post", `/api/requests/${request._id}/respond`, donor.token);
    expect(res.status).toBe(400);

    const stored = await BloodRequest.findById(request._id);
    expect(stored.responders).toHaveLength(0);
  });

  test("a donor in another city does not see the request", async () => {
    await createVerifiedRequest(requester, hospital, { bloodGroup: "A+" });
    const nearby = await createDonor({ bloodGroup: "O-", city: "jaipur" });
    const faraway = await createDonor({ bloodGroup: "O-", city: "mumbai" });

    const nearbyFeed = await call("get", "/api/requests/feed", nearby.token);
    expect(nearbyFeed.body.requests).toHaveLength(1);

    const farawayFeed = await call("get", "/api/requests/feed", faraway.token);
    expect(farawayFeed.status).toBe(200);
    expect(farawayFeed.body.requests).toEqual([]);
  });

  test("GET /api/requests/:id/matches returns the right count", async () => {
    const request = await createRequest(requester.token, hospital.user._id, {
      bloodGroup: "A+",
    });

    // should match: right group, same city, available, past the donation gap
    await createDonor({ bloodGroup: "O-", sex: "male" });
    await createDonor({ bloodGroup: "A+", sex: "female" });
    await createDonor({ bloodGroup: "A-", sex: "male", lastDonationDate: daysAgo(100) });

    // should not match
    await createDonor({ bloodGroup: "A+", sex: "female", lastDonationDate: daysAgo(100) }); // female gap is 120
    await createDonor({ bloodGroup: "O-", sex: "male", lastDonationDate: daysAgo(30) }); // donated too recently
    await createDonor({ bloodGroup: "B+", sex: "male" }); // cannot give to A+
    await createDonor({ bloodGroup: "O-", sex: "male", city: "mumbai" }); // other city
    const unavailable = await createDonor({ bloodGroup: "O-", sex: "male" });
    const off = await call("patch", "/api/donors/me", unavailable.token, { isAvailable: false });
    expect(off.status).toBe(200);

    // the requester is a compatible donor too, but never matches their own request
    const own = await call("post", "/api/donors/me", requester.token, {
      bloodGroup: "O-",
      sex: "male",
      city: "jaipur",
    });
    expect(own.status).toBe(201);

    const res = await call("get", `/api/requests/${request._id}/matches`, requester.token);
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(3);
    expect(res.body.matches).toHaveLength(3);
    expect(res.body.matches.map((m) => m.bloodGroup).sort()).toEqual(["A+", "A-", "O-"]);
  });
});

// ------------------------------------------------------------- 4. validation

describe("request validation", () => {
  let hospital;
  let requester;

  beforeEach(async () => {
    hospital = await createHospital();
    requester = await register();
  });

  test("unitsNeeded of 0 is rejected", async () => {
    const res = await postRequest(requester.token, hospital.user._id, { unitsNeeded: 0 });
    expect(res.status).toBe(400);
    expect(res.body.errors.unitsNeeded).toBeDefined();
  });

  test("a neededBy date in the past is rejected", async () => {
    const res = await postRequest(requester.token, hospital.user._id, {
      neededBy: daysAgo(2),
    });
    expect(res.status).toBe(400);
    expect(res.body.errors.neededBy).toBeDefined();
  });

  test("a pending hospital cannot be chosen", async () => {
    const pending = await createHospital({ approve: false });

    const res = await postRequest(requester.token, pending.user._id);
    expect(res.status).toBe(400);
    expect(await BloodRequest.countDocuments()).toBe(0);
  });

  test("a fourth open request from the same user gets 409", async () => {
    for (let i = 0; i < 3; i += 1) {
      const res = await postRequest(requester.token, hospital.user._id);
      expect(res.status).toBe(201);
    }

    const fourth = await postRequest(requester.token, hospital.user._id);
    expect(fourth.status).toBe(409);
    expect(await BloodRequest.countDocuments({ requestedBy: requester.user._id })).toBe(3);
  });
});
