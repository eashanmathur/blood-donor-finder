const BloodRequest = require("../models/BloodRequest");
const Donor = require("../models/Donor");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const {
  findMatchingDonors,
  getCompatibleDonorGroups,
  getRecipientGroupsFor,
  isEligibleToDonate,
} = require("../services/matchingService");

const MAX_OPEN_REQUESTS = 3;
const URGENCY_RANK = { critical: 0, urgent: 1, normal: 2 };

async function loadRequest(id) {
  const request = await BloodRequest.findById(id);
  if (!request) {
    throw new AppError("Request not found", 404);
  }
  return request;
}

function canManage(request, user) {
  return (
    request.requestedBy.equals(user._id) ||
    request.hospital.equals(user._id) ||
    user.role === "admin"
  );
}

function ensureOwnHospital(request, user) {
  if (!request.hospital.equals(user._id)) {
    throw new AppError("This request was sent to a different hospital", 403);
  }
}

async function listHospitals(req, res) {
  const filter = { role: "hospital", hospitalStatus: "approved" };
  if (req.query.city) {
    filter.city = String(req.query.city).toLowerCase();
  }
  const hospitals = await User.find(filter).select("name city").sort("name");
  res.json({ hospitals });
}

async function createRequest(req, res) {
  const { hospitalId, patientName, bloodGroup, unitsNeeded, urgency, neededBy, notes } =
    req.body;

  const hospital = await User.findOne({
    _id: hospitalId,
    role: "hospital",
    hospitalStatus: "approved",
  });
  if (!hospital) {
    throw new AppError("Choose an approved hospital", 400);
  }

  const openCount = await BloodRequest.countDocuments({
    requestedBy: req.user._id,
    status: { $in: ["pending_verification", "verified"] },
  });
  if (openCount >= MAX_OPEN_REQUESTS) {
    throw new AppError(`You can have at most ${MAX_OPEN_REQUESTS} open requests`, 409);
  }

  const request = await BloodRequest.create({
    requestedBy: req.user._id,
    hospital: hospital._id,
    city: hospital.city,
    patientName,
    bloodGroup,
    unitsNeeded,
    urgency,
    neededBy,
    notes,
  });

  res.status(201).json({ request });
}

async function listMyRequests(req, res) {
  const requests = await BloodRequest.find({ requestedBy: req.user._id })
    .sort({ createdAt: -1 })
    .populate("hospital", "name city");
  res.json({ requests });
}

async function hospitalQueue(req, res) {
  const requests = await BloodRequest.find({
    hospital: req.user._id,
    status: { $ne: "cancelled" },
  })
    .sort({ createdAt: -1 })
    .populate("requestedBy", "name phone");
  res.json({ requests });
}

async function donorFeed(req, res) {
  const donor = await Donor.findOne({ user: req.user._id });
  if (!donor) {
    throw new AppError("Create a donor profile first", 404);
  }

  const requests = await BloodRequest.find({
    status: "verified",
    city: donor.city,
    bloodGroup: { $in: getRecipientGroupsFor(donor.bloodGroup) },
    requestedBy: { $ne: req.user._id },
  })
    .sort({ createdAt: -1 })
    .populate("hospital", "name city");

  const feed = requests
    .sort((a, b) => URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency])
    .map((request) => ({
      _id: request._id,
      patientName: request.patientName,
      bloodGroup: request.bloodGroup,
      unitsNeeded: request.unitsNeeded,
      urgency: request.urgency,
      neededBy: request.neededBy,
      notes: request.notes,
      hospital: request.hospital,
      createdAt: request.createdAt,
      hasResponded: request.responders.some((r) => r.donor.equals(donor._id)),
    }));

  res.json({ isEligible: isEligibleToDonate(donor), requests: feed });
}

async function getRequest(req, res) {
  const request = await loadRequest(req.params.id);
  if (!canManage(request, req.user)) {
    throw new AppError("You cannot view this request", 403);
  }

  await request.populate([
    { path: "hospital", select: "name city phone" },
    { path: "requestedBy", select: "name phone" },
    {
      path: "responders.donor",
      select: "bloodGroup user",
      populate: { path: "user", select: "name phone" },
    },
  ]);

  res.json({ request });
}

async function getMatches(req, res) {
  const request = await loadRequest(req.params.id);
  if (!canManage(request, req.user)) {
    throw new AppError("You cannot view this request", 403);
  }

  const donors = await findMatchingDonors(request).populate("user", "name");
  const matches = donors
    .filter((donor) => donor.user && !donor.user._id.equals(request.requestedBy))
    .map((donor) => ({
      firstName: donor.user.name.split(" ")[0],
      bloodGroup: donor.bloodGroup,
    }));

  res.json({ count: matches.length, matches });
}

async function verifyRequest(req, res) {
  const request = await loadRequest(req.params.id);
  ensureOwnHospital(request, req.user);
  if (request.status !== "pending_verification") {
    throw new AppError(`This request is already ${request.status}`, 409);
  }

  request.status = "verified";
  request.verifiedAt = new Date();
  await request.save();
  res.json({ request });
}

async function rejectRequest(req, res) {
  const request = await loadRequest(req.params.id);
  ensureOwnHospital(request, req.user);
  if (request.status !== "pending_verification") {
    throw new AppError(`This request is already ${request.status}`, 409);
  }

  request.status = "rejected";
  request.rejectionReason = req.body.reason;
  await request.save();
  res.json({ request });
}

async function respondToRequest(req, res) {
  const request = await loadRequest(req.params.id);
  if (request.status !== "verified") {
    throw new AppError("This request is not open for responses", 409);
  }
  if (request.requestedBy.equals(req.user._id)) {
    throw new AppError("You cannot respond to your own request", 400);
  }

  const donor = await Donor.findOne({ user: req.user._id });
  if (!donor) {
    throw new AppError("Create a donor profile first", 404);
  }
  if (!getCompatibleDonorGroups(request.bloodGroup).includes(donor.bloodGroup)) {
    throw new AppError("Your blood group is not compatible with this request", 400);
  }
  if (!donor.isAvailable) {
    throw new AppError("Mark yourself as available first", 400);
  }
  if (!isEligibleToDonate(donor)) {
    throw new AppError("You are not eligible to donate yet", 400);
  }

  const result = await BloodRequest.updateOne(
    { _id: request._id, status: "verified", "responders.donor": { $ne: donor._id } },
    { $push: { responders: { donor: donor._id, respondedAt: new Date() } } }
  );
  if (result.modifiedCount === 0) {
    throw new AppError("You have already responded to this request", 409);
  }

  res.status(201).json({
    message: "Thank you. The family and the hospital can now see your contact details.",
  });
}

async function fulfillRequest(req, res) {
  const request = await loadRequest(req.params.id);
  ensureOwnHospital(request, req.user);
  if (request.status !== "verified") {
    throw new AppError("Only verified requests can be marked as fulfilled", 409);
  }

  const donorIds = [...new Set((req.body.donorIds || []).map(String))];
  const responderIds = request.responders.map((r) => String(r.donor));
  if (donorIds.some((id) => !responderIds.includes(id))) {
    throw new AppError("Only donors who responded can be confirmed", 400);
  }

  const now = new Date();
  if (donorIds.length > 0) {
    await Donor.updateMany(
      { _id: { $in: donorIds } },
      {
        $push: { donations: { request: request._id, donatedOn: now } },
        $set: { lastDonationDate: now },
      }
    );
  }

  request.status = "fulfilled";
  request.confirmedDonors = donorIds;
  await request.save();
  res.json({ request });
}

async function cancelRequest(req, res) {
  const request = await loadRequest(req.params.id);
  if (!request.requestedBy.equals(req.user._id)) {
    throw new AppError("Only the person who posted this request can cancel it", 403);
  }
  if (!["pending_verification", "verified"].includes(request.status)) {
    throw new AppError(`This request is already ${request.status}`, 409);
  }

  request.status = "cancelled";
  await request.save();
  res.json({ request });
}

module.exports = {
  listHospitals,
  createRequest,
  listMyRequests,
  hospitalQueue,
  donorFeed,
  getRequest,
  getMatches,
  verifyRequest,
  rejectRequest,
  respondToRequest,
  fulfillRequest,
  cancelRequest,
};
