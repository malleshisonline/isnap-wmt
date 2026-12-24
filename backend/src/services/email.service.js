
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  // Reuse an open, logged-in connection instead of a new TLS + login handshake per email.
  pool: true,
  maxConnections: 2, // small, well under provider limits
  maxMessages: 100, // recycle a connection after 100 emails
  // Bounded waits so one hung connection can't block the emails queued behind it
  connectionTimeout: 15000,
  greetingTimeout: 15000,
  socketTimeout: 30000,
});

// A pooled connection can fail while idle; log it instead of crashing the process.
transporter.on("error", (err) => {
  console.error("SMTP pool error:", err.message);
});

async function sendInvitationEmail({ email, name, invitationUrl }) {
  console.log("Sending invitation email to:", email, "with name:", name, "and invitation URL:", invitationUrl);
  return transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: "Your iSnap WMT account invitation",
    text: [
      `Hello ${name},`,
      "",
      "An administrator has created an iSnap WMT account for you.",
      "Open the link below to verify your email and set your password:",
      invitationUrl,
      "",
      "This invitation expires in 24 hours.",
      "If you were not expecting this invitation, contact your administrator.",
    ].join("\n"),
    html: `
      <div style="font-family:Arial,sans-serif;line-height:1.6">
        <h2>Welcome to iSnap WMT</h2>
        <p>Hello ${escapeHtml(name)},</p>
        <p>An administrator has created an account for you.</p>
        <p>Verify your email and set your password to continue.</p>
        <p>
          <a href="${escapeHtml(invitationUrl)}"
             style="background:#1f3d2b;color:white;padding:12px 18px;
                    border-radius:6px;text-decoration:none">
            Accept invitation
          </a>
        </p>
        <p>This link expires in 24 hours and can only be used once.</p>
        <p>If you were not expecting this invitation, contact your administrator.</p>
      </div>
    `,
  });
}

export async function sendPasswordResetEmail({
  email,
  name,
  resetUrl,
}) {
  return transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: "Reset your iSnap WMT password",

    text: [
      `Hello ${name},`,
      "",
      "We received a request to reset your iSnap WMT password.",
      "Open the link below to choose a new password:",
      resetUrl,
      "",
      "This link expires in 15 minutes and can only be used once.",
      "If you did not request this reset, you can ignore this email.",
    ].join("\n"),

    html: `
      <div style="font-family:Arial,sans-serif;line-height:1.6">
        <h2>Reset your iSnap WMT password</h2>
        <p>Hello ${escapeHtml(name)},</p>
        <p>We received a request to reset your password.</p>
        <p>
          <a href="${escapeHtml(resetUrl)}"
             style="background:#1f3d2b;color:white;padding:12px 18px;
                    border-radius:6px;text-decoration:none">
            Reset Password
          </a>
        </p>
        <p>This link expires in 15 minutes and can only be used once.</p>
        <p>If you did not request this reset, you can safely ignore this email.</p>
      </div>
    `,
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

export const sendMail = ({ to, subject, text }) =>
  transporter.sendMail({ from: process.env.MAIL_FROM, to, subject, text });



export default sendInvitationEmail