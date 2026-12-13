const mongoose = require("mongoose");
const ref = mongoose.Schema.Types.ObjectId;
const schema = new mongoose.Schema(
  {
    property: { type: ref, required: true, ref: "Property" },
    title: String,
    reminded: Boolean,
    owner: { type: ref, index: true },
    sender: { type: ref, required: true, index: true },
    email: String,
    history: [{ at: Date, status: String, scheduledAt: Date }],
    scheduledAt: { type: Date, required: true },
    message: { type: String, maxlength: 1000 },
    status: {
      type: String,
      enum: ["Pending", "Approved", "Declined", "Cancelled", "Completed"],
      default: "Pending",
    },
  },
  { timestamps: true },
);
schema.index(
  { property: 1, scheduledAt: 1 },
  { unique: true, partialFilterExpression: { status: "Approved" } },
);
schema.index(
  { sender: 1, property: 1, scheduledAt: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ["Pending", "Approved"] } },
  },
);
module.exports = mongoose.model("Visit", schema);
