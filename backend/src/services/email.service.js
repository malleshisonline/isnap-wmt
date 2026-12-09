
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

async function sendInvitationEmail({ email, name, invitationUrl }) {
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

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}


export default sendInvitationEmail