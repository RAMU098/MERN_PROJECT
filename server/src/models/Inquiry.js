const mongoose = require("mongoose");
module.exports = mongoose.model(
  "Inquiry",
  new mongoose.Schema(
    {
      property: { type: mongoose.Schema.Types.ObjectId, ref: "Property" },
      title: String,
      sender: { type: mongoose.Schema.Types.ObjectId, index: true },
      owner: { type: mongoose.Schema.Types.ObjectId, index: true },
      status: { type: String, default: "Open", enum: ["Open", "Resolved"] },
      email: {
        type: String,
        required: true,
        maxlength: 254,
        match: /^[^\s@]+@[^\s@]+\.\S+$/,
      },
      message: { type: String, trim: true, required: true, maxlength: 2000 },
    },
    { timestamps: true },
  ),
);
