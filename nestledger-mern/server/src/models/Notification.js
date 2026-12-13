const m = require("mongoose");
module.exports = m.model(
  "Notification",
  new m.Schema(
    {
      user: { type: m.Schema.Types.ObjectId, index: true, required: true },
      kind: String,
      text: { type: String, required: true },
      read: { type: Boolean, default: false },
    },
    { timestamps: true },
  ),
);
