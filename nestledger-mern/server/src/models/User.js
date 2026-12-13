const mongoose = require("mongoose");
const user = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      lowercase: true,
      unique: true,
      maxlength: 254,
    },
    verifiedAt: Date,
    confirmHash: { type: String, select: false },
    confirmUntil: { type: Date, select: false },
    muted: [String],
    avatar: String,
    blocked: [mongoose.Schema.Types.ObjectId],
    suspended: Boolean,
    resetHash: { type: String, select: false, index: true },
    resetExpires: { type: Date, select: false },
    passwordHash: { type: String, select: false },
    googleId: { type: String, unique: true, sparse: true, select: false },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    version: { type: Number, default: 0 },
    recent: [{ type: mongoose.Schema.Types.ObjectId, ref: "Property" }],
    saved: [{ type: mongoose.Schema.Types.ObjectId, ref: "Property" }],
  },
  { timestamps: true },
);
module.exports = mongoose.model("User", user);
