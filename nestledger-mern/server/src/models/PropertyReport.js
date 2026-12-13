const m = require("mongoose");
const schema = new m.Schema(
  {
    user: { type: m.Schema.Types.ObjectId, required: true },
    property: { type: m.Schema.Types.ObjectId, required: true },
    title: String,
    reason: {
      type: String,
      required: true,
      enum: [
        "Incorrect location",
        "Incorrect price",
        "Duplicate listing",
        "Misleading photographs",
        "Unavailable property",
        "Suspicious listing",
      ],
    },
    resolved: { type: Boolean, default: false },
  },
  { timestamps: true },
);
schema.index({ user: 1, property: 1, reason: 1 }, { unique: true });
module.exports = m.model("PropertyReport", schema);
