const mongoose = require("mongoose");
const {
  BLOOD_GROUPS,
  URGENCY_LEVELS,
  REQUEST_STATUSES,
  CITIES,
} = require("../config/constants");

const { ObjectId } = mongoose.Schema.Types;

const responderSchema = new mongoose.Schema(
  {
    donor: { type: ObjectId, ref: "Donor", required: true },
    respondedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const bloodRequestSchema = new mongoose.Schema(
  {
    requestedBy: {
      type: ObjectId,
      ref: "User",
      required: true,
    },
    hospital: {
      type: ObjectId,
      ref: "User",
      required: [true, "Hospital is required"],
    },
    patientName: {
      type: String,
      required: [true, "Patient name is required"],
      trim: true,
      maxlength: [80, "Patient name is too long"],
    },
    bloodGroup: {
      type: String,
      required: [true, "Blood group is required"],
      enum: {
        values: BLOOD_GROUPS,
        message: "{VALUE} is not a valid blood group",
      },
    },
    unitsNeeded: {
      type: Number,
      required: [true, "Number of units is required"],
      min: [1, "At least 1 unit is needed"],
      max: [10, "A single request can ask for at most 10 units"],
      validate: {
        validator: Number.isInteger,
        message: "Units must be a whole number",
      },
    },
    urgency: {
      type: String,
      enum: URGENCY_LEVELS,
      default: "normal",
    },
    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
      lowercase: true,
      enum: {
        values: CITIES,
        message: "{VALUE} is not a supported city",
      },
    },
    neededBy: {
      type: Date,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, "Notes can be at most 500 characters"],
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: "pending_verification",
    },
    rejectionReason: {
    type: String,
    trim: true,
    maxlength: [300, "Reason can be at most 300 characters"],
    required: [
        function () {
          return this.status === "rejected";
        },
        "Give a reason when rejecting a request",
      ],
    },
    verifiedAt: {
      type: Date,
    },
    responders: {
      type: [responderSchema],
      default: [],
    },
    confirmedDonors: [{ type: ObjectId, ref: "Donor" }],
  },
  { timestamps: true }
);

bloodRequestSchema.index({ status: 1, city: 1, bloodGroup: 1 });
bloodRequestSchema.index({ hospital: 1, status: 1 });
bloodRequestSchema.index({ requestedBy: 1, createdAt: -1 });

module.exports = mongoose.model("BloodRequest", bloodRequestSchema);
