const mongoose = require("mongoose");
const { BLOOD_GROUPS, SEX_OPTIONS, CITIES } = require("../config/constants");

const donationSchema = new mongoose.Schema(
  {
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BloodRequest",
      required: true,
    },
    donatedOn: {
      type: Date,
      required: true,
      validate: {
        validator: (value) => value <= new Date(),
        message: "Donation date cannot be in the future",
      },
    },
  },
  { _id: false }
);

const donorSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    bloodGroup: {
      type: String,
      required: [true, "Blood group is required"],
      enum: {
        values: BLOOD_GROUPS,
        message: "{VALUE} is not a valid blood group",
      },
    },
    sex: {
      type: String,
      required: [true, "Sex is required to work out the donation gap"],
      enum: SEX_OPTIONS,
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
    lastDonationDate: {
      type: Date,
      default: null,
      validate: {
        validator: (value) => !value || value <= new Date(),
        message: "Last donation date cannot be in the future",
      },
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    donations: {
      type: [donationSchema],
      default: [],
    },
  },
  { timestamps: true }
);

donorSchema.index({ bloodGroup: 1, city: 1 });

module.exports = mongoose.model("Donor", donorSchema);
