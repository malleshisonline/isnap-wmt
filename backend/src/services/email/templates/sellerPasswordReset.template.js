import { BRAND, SITE, escapeHtml, renderLayout } from './emailLayout.js';

export const sellerPasswordResetTemplate = ({
  sellerName,
  resetUrl,
  expiresInMinutes = 30,
  logoSrc,
  heroSrc,
}) => {
  const subject = 'Reset your iSNAP seller account password';

  const text =
    `Hello ${sellerName},\n\n` +
    `We received a request to reset the password for your iSNAP seller account.\n\n` +
    `Reset your password: ${resetUrl}\n\n` +
    `This link expires in ${expiresInMinutes} minutes and can be used only once.\n` +
    `If you did not request this, you can ignore this email. Your password will stay the same.\n\n` +
    `Need help? ${SITE.email} | ${SITE.phone}\n\nTeam iSNAP`;

  const bodyHtml = `
    <p style="margin:0 0 8px;">Hello <b>${escapeHtml(sellerName)}</b>,</p>
    <p style="margin:0 0 24px;">We received a request to reset the password for your iSNAP seller account. Click the button below to choose a new one.</p>

    <!-- button -->
    <table cellpadding="0" cellspacing="0" role="presentation" style="margin:0 0 12px;">
      <tr><td style="background:${BRAND.accent};border-radius:8px;">
        <a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:14px 38px;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;">Reset my password &rarr;</a>
      </td></tr>
    </table>

    <!-- expiry -->
    <table cellpadding="0" cellspacing="0" role="presentation" style="margin:0 0 24px;">
      <tr><td style="background:${BRAND.accentSoft};border-radius:20px;padding:6px 14px;font-size:12px;color:${BRAND.primary};">
        &#9201; This link expires in <b>${expiresInMinutes} minutes</b> and works only once.
      </td></tr>
    </table>

    <p style="margin:0 0 6px;font-size:12px;color:${BRAND.muted};">Button not working? Copy and paste this link into your browser:</p>
    <p style="margin:0 0 28px;font-size:12px;word-break:break-all;">
      <a href="${escapeHtml(resetUrl)}" style="color:${BRAND.accent};">${escapeHtml(resetUrl)}</a>
    </p>

    <!-- not you -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#fff8e6;border-radius:8px;">
      <tr><td style="padding:14px 18px;font-size:13px;line-height:1.6;color:#7a5b00;">
        <b>Did not request this?</b><br/>
        You can safely ignore this email, and your password will not change. If you keep getting these emails,
        please contact us at <a href="mailto:${SITE.email}" style="color:#7a5b00;">${SITE.email}</a>.
      </td></tr>
    </table>

    <p style="margin:24px 0 0;font-size:12px;color:${BRAND.muted};">
      For your security, iSNAP staff will never ask for your password.
    </p>`;

  const html = renderLayout({
    title: subject,
    preheader: `Reset your iSNAP password. This link expires in ${expiresInMinutes} minutes.`,
    kicker: 'Account security',
    heading: 'Reset your password',
    subheading: 'Let us get you back into your seller account.',
    bodyHtml,
    logoSrc,
    heroSrc,
  });

  return { subject, text, html };
};