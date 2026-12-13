const mongoose = require("mongoose");

async function connectDB(uri) {
  if (!uri)
    throw new Error(
      "MONGODB_URI is not set. Copy server/.env.example to server/.env",
    );
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  return mongoose.connection;
}

module.exports = connectDB;
