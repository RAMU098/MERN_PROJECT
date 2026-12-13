require("dotenv").config();
const mongoose = require("mongoose");
async function migrate() {
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false });
  const collection = mongoose.connection.db.collection("properties");
  const apply = process.argv.includes("--apply");
  let eligible = 0,
    updated = 0;
  for await (const row of collection.find(
    { location: { $exists: false } },
    { projection: { latitude: 1, longitude: 1 } },
  )) {
    const { latitude, longitude, _id } = row;
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180
    )
      continue;
    eligible++;
    if (apply)
      updated += (
        await collection.updateOne(
          { _id, latitude, longitude, location: { $exists: false } },
          {
            $set: {
              location: { type: "Point", coordinates: [longitude, latitude] },
              locationStatus: "approximate",
            },
          },
        )
      ).modifiedCount;
  }
  console.log({ total: await collection.countDocuments(), eligible, updated });
}
migrate()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
