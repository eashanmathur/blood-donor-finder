const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { USER_ROLES, HOSPITAL_STATUSES, CITIES } = require("../config/constants");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name is too short"],
      maxlength: [80, "Name is too long"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Email is not valid"],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters"],
      select: false,
    },
    phone: {
      type: String,
      trim: true,
      required: [true, "Phone number is required"],
      match: [/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"],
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
    role: {
      type: String,
      enum: USER_ROLES,
      default: "user",
    },
    registrationNumber: {
      type: String,
      trim: true,
      uppercase: true,
      required: [
        function () {
          return this.role === "hospital";
        },
        "Hospitals must give a registration number",
      ],
    },
    hospitalStatus: {
      type: String,
      enum: HOSPITAL_STATUSES,
    },
  },
  { timestamps: true }
);

userSchema.pre("validate", function () {
  if (this.role === "hospital") {
    if (!this.hospitalStatus) {
      this.hospitalStatus = "pending";
    }
  } else {
    this.hospitalStatus = undefined;
    this.registrationNumber = undefined;
  }
});

userSchema.index(
  { registrationNumber: 1 },
  { unique: true, partialFilterExpression: { role: "hospital", hospitalStatus: "approved" } }
);

userSchema.index({ role: 1, hospitalStatus: 1 });

userSchema.pre("save", async function () {
  if (!this.isModified("password")) {
    return;
  }
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model("User", userSchema);
