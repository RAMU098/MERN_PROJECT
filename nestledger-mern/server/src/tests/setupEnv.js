// Runs before every test file.
// 1) loads server/.env, 2) remembers the dev database name, 3) removes MONGODB_URI
// so nothing in the test run can connect to the development database by accident.
require("dotenv").config();
process.env.NODE_ENV = "test";
const dbName = (uri) => {
  try {
    return new URL(uri).pathname.replace("/", "");
  } catch {
    return "";
  }
};
process.env.DEV_DB_NAME = dbName(process.env.MONGODB_URI || "");
delete process.env.MONGODB_URI;
process.env.JWT_SECRET = require("crypto").randomBytes(32).toString("hex");
