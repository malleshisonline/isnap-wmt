// providers/smtp.provider.js
import nodemailer from 'nodemailer';

const port = Number(process.env.SMTP_PORT) || 587;

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port,
  secure: port === 465,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

export const send = async ({ to, subject, html, text, attachments }) => {
  const info = await transporter.sendMail({
    from: `"${process.env.MAIL_FROM_NAME || 'iSNAP'}" <${process.env.MAIL_FROM}>`,
    to,
    subject,
    html,
    text,
    attachments,
  });
  return { messageId: info.messageId };
};