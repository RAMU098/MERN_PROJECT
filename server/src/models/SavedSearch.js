const m = require("mongoose");
const schema = new m.Schema(
  {
    user: { type: m.Schema.Types.ObjectId, required: true },
    query: { type: String, maxlength: 1500, required: true },
  },
  { timestamps: true },
);
schema.index({ user: 1, query: 1 }, { unique: true });
module.exports = m.model("SavedSearch", schema);
