const nodemailer = require("nodemailer");
function configured() {
  return ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "EMAIL_FROM"].every(
    (key) => process.env[key],
  );
}
async function sendReset(to, token, verify = false) {
  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: true,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  const link = new URL(
    "/reset-password/" + token,
    process.env.CLIENT_ORIGIN || "http://localhost:5173",
  );
  await transport.sendMail({
    from: process.env.EMAIL_FROM,
    to,
    subject: verify
      ? "Verify your NestLedger email"
      : "Reset your NestLedger password",
    text: verify
      ? "Your NestLedger verification code is " +
        token +
        ". Enter it in Profile within 20 minutes. Do not share this code."
      : "Use this link within 20 minutes to change your password. If you did not request it, ignore this message.\n" +
        link.href,
  });
}
module.exports = { configured, sendReset };
