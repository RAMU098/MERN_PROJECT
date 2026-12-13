const User = require("../models/User"),
  Notification = require("../models/Notification");
async function notice(user, text, kind = "activity") {
  if (!user) return;
  try {
    if (!(await User.exists({ _id: user, muted: { $ne: kind } }))) return;
    await Notification.create({ user, text, kind });
    await require("../routes/conversations").signal(String(user), "notice");
  } catch {
    console.error("Notification delivery failed");
  }
}
async function reminders() {
  const Visit = require("../models/Visit");
  const rows = await Visit.find({
    status: "Approved",
    reminded: { $ne: true },
    scheduledAt: { $gt: new Date(), $lte: new Date(Date.now() + 86400000) },
  }).limit(100);
  for (const row of rows)
    if (
      (
        await Visit.updateOne(
          {
            _id: row.id,
            status: "Approved",
            scheduledAt: row.scheduledAt,
            reminded: { $ne: true },
          },
          { reminded: true },
        )
      ).modifiedCount
    )
      for (const uid of [row.owner, row.sender])
        await notice(
          uid,
          "Visit within 24 hours · " +
            row.title +
            " · " +
            row.scheduledAt.toISOString(),
          "reminders",
        );
}
module.exports = { notice, reminders };
