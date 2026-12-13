// Isolated browser suite only. Replace the certificate source, leaving Google's signature, issuer, audience and expiry checks intact.
import { generateKeyPairSync, randomUUID } from "node:crypto";
export function install(require) {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const { OAuth2Client } = require("google-auth-library");
  OAuth2Client.prototype.getFederatedSignonCertsAsync = async () => ({
    certs: { fixture: publicKey.export({ type: "spki", format: "pem" }) },
  });
  const aud = randomUUID() + ".apps.googleusercontent.com";
  process.env.GOOGLE_CLIENT_ID = process.env.VITE_GOOGLE_CLIENT_ID = aud;
  const user = {
    iss: "https://accounts.google.com",
    aud,
    sub: randomUUID(),
    email: "visitor@example.test",
    email_verified: true,
    name: "Test Visitor",
    picture: "https://images.example.test/avatar.png",
  };
  const sign = (overrides, expiresIn = 600) =>
    require("jsonwebtoken").sign({ ...user, ...overrides }, privateKey, {
      algorithm: "RS256",
      keyid: "fixture",
      expiresIn,
    });
  process.env.TEST_GOOGLE_FIXTURES = JSON.stringify({
    valid: sign({}),
    other: sign({ sub: randomUUID(), email: "existing@example.test" }),
    wrong: sign({ aud: "unrelated" }),
    unverified: sign({ email_verified: false }),
    expired: sign({}, -3600),
    issuer: sign({ iss: "https://example.test" }),
  });
}
