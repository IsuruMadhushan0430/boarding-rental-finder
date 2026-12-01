const nodemailer = require("nodemailer");

let transporter;

const getTransporter = () => {
  if (transporter) return transporter;

  const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;
  const port = Number(process.env.SMTP_PORT || 587);
  const secureSetting = process.env.SMTP_SECURE?.toLowerCase();
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    throw new Error("SMTP_HOST, SMTP_USER, and SMTP_PASS are required.");
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_PORT must be an integer between 1 and 65535.");
  }
  if (secureSetting && !["true", "false"].includes(secureSetting)) {
    throw new Error("SMTP_SECURE must be true or false.");
  }

  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: secureSetting
      ? secureSetting === "true"
      : port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return transporter;
};

const sendPasswordResetEmail = async ({ email, token }) => {
  if (!process.env.CLIENT_URL) {
    throw new Error("CLIENT_URL is required to create password reset links.");
  }

  const clientUrl = new URL(process.env.CLIENT_URL);
  if (!["http:", "https:"].includes(clientUrl.protocol)) {
    throw new Error("CLIENT_URL must use HTTP or HTTPS.");
  }
  const resetUrl = new URL("/reset-password", clientUrl);
  resetUrl.hash = new URLSearchParams({ token }).toString();

  await getTransporter().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: email,
    subject: "Reset your BoardingHub password",
    text: `Use this link within 1 hour to reset your BoardingHub password: ${resetUrl.toString()}\n\nIf you did not request a reset, you can ignore this email.`,
    html: `<p>Use the link below within 1 hour to reset your BoardingHub password.</p><p><a href="${resetUrl.toString()}">Reset password</a></p><p>If you did not request a reset, you can ignore this email.</p>`,
  });
};

module.exports = { sendPasswordResetEmail };
