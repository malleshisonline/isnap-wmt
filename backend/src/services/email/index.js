// index.js
import { fileURLToPath } from 'node:url';
import * as consoleProvider from './providers/console.provider.js';
import * as smtpProvider from './providers/smtp.provider.js';
import { sellerCredentialsTemplate } from './templates/sellerCredentials.template.js';
import { sellerPasswordResetTemplate } from './templates/sellerPasswordReset.template.js';

const providers = { console: consoleProvider, smtp: smtpProvider };
const logoPath = fileURLToPath(new URL('../../public/isnapLogo.png', import.meta.url));
const sellerCredentialsAttachments = [
  {
    filename: 'isnapLogo.png',
    path: logoPath,
    cid: 'isnap-logo@isnap',
  },
];

const provider = providers[process.env.EMAIL_PROVIDER || 'console'];
if (!provider) throw new Error(`Unknown EMAIL_PROVIDER: ${process.env.EMAIL_PROVIDER}`);

// generic sender
export const sendEmail = (message) => provider.send(message);

// use-case functions (what the rest of the app calls)
export const sendSellerCredentials = ({ email, businessName, password ,services = [] }) => {
  const loginUrl = `${process.env.FRONTEND_URL}/seller/login`;
  const { subject, html, text } = sellerCredentialsTemplate({ businessName, email, password, loginUrl });
  return sendEmail({
    to: email,
    subject,
    html,
    text,
    attachments: sellerCredentialsAttachments,
  });
};

export const sendSellerPasswordReset = ({ email, sellerName, token }) => {
  const baseUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  const resetUrl = `${baseUrl}/seller/reset-password?token=${encodeURIComponent(token)}`;

  const { subject, html, text } = sellerPasswordResetTemplate({
    sellerName,
    resetUrl,
    expiresInMinutes: 30,
    logoSrc: 'cid:isnap-logo',       // must match the cid in sellerCredentialsAttachments
    heroSrc: 'cid:isnap-hero',       // same here
  });

  return sendEmail({
    to: email,
    subject,
    html,
    text,
    attachments: sellerCredentialsAttachments,
  });
};