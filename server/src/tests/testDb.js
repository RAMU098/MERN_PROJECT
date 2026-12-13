const mongoose = require("mongoose");

const dbName = (uri) => {
  try {
    return new URL(uri).pathname.replace("/", "");
  } catch {
    return "";
  }
};

// Safety rule: only connect to a database whose name ends in "_test" and
// is not the development database. Cleanup runs ONLY after this check passes.
function getSafeTestUri() {
  const uri =
    process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27017/nestledger_test";
  const name = dbName(uri);
  if (!name.endsWith("_test") || name === process.env.DEV_DB_NAME) {
    throw new Error(
      `Refusing to run tests: "${name}" is not a safe test database (must end with _test and differ from the dev DB).`,
    );
  }
  return uri;
}

async function connectTestDb() {
  const uri = getSafeTestUri();
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  const actual = mongoose.connection.name;
  if (!actual.endsWith("_test"))
    throw new Error(`Connected to "${actual}", which is not a test database.`);
}

async function clearTestDb() {
  if (!mongoose.connection.name?.endsWith("_test"))
    throw new Error("Refusing to clear a non-test database");
  await mongoose.connection.db.dropDatabase();
}

async function closeTestDb() {
  await mongoose.disconnect();
}

module.exports = { connectTestDb, clearTestDb, closeTestDb, getSafeTestUri };
