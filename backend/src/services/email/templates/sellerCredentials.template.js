import { BRAND, SITE, LOGO_CID, escapeHtml, renderLayout } from './emailLayout.js';

const formatINR = (n) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(n));

export const sellerCredentialsTemplate = ({
  businessName,
  email,
  password,
  loginUrl,
  services = [],                                  // [{ name, cost, durationDays }]
  logoSrc = `cid:${LOGO_CID}`,
  heroSrc = process.env.EMAIL_HERO_URL,           // public https URL, 1200x440 JPG
}) => {
  const subject = 'Welcome to iSNAP: your seller account is ready';

  // ───────── plain-text version ─────────
  const servicesText = services.length
    ? '\nYour services:\n' +
      services.map((s) => `- ${s.name}: ${formatINR(s.cost)}, ${s.durationDays} days`).join('\n') +
      '\n'
    : '';

  const text =
    `Hello ${businessName},\n\n` +
    `Welcome to iSNAP, your ${SITE.tagline}. Your seller account has been created.\n\n` +
    `Login: ${loginUrl}\nEmail: ${email}\nTemporary password: ${password}\n` +
    servicesText +
    `\nNext steps:\n1. Sign in and change your temporary password\n` +
    `2. Review and accept the service agreement\n3. Complete your business details\n4. Upload your products\n\n` +
    `Need help? ${SITE.email} | ${SITE.phone}\n\nTeam iSNAP\n${SITE.url}`;

  // ───────── building blocks ─────────
  const servicesRows = services
    .map(
      (s) => `
    <tr>
      <td style="padding:12px 14px;border-top:1px solid ${BRAND.border};font-size:14px;color:${BRAND.text};">${escapeHtml(s.name)}</td>
      <td align="right" style="padding:12px 14px;border-top:1px solid ${BRAND.border};font-size:14px;color:${BRAND.text};white-space:nowrap;">${formatINR(s.cost)}</td>
      <td align="right" style="padding:12px 14px;border-top:1px solid ${BRAND.border};font-size:14px;color:${BRAND.text};white-space:nowrap;">${Number(s.durationDays)} days</td>
    </tr>`,
    )
    .join('');

  const servicesBlock = services.length
    ? `
    <h2 style="margin:32px 0 12px;font-size:18px;color:${BRAND.primary};">Your services</h2>
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border:1px solid ${BRAND.border};border-radius:8px;border-collapse:separate;overflow:hidden;">
      <tr style="background:${BRAND.accentSoft};">
        <th align="left" style="padding:10px 14px;font-size:11px;letter-spacing:1px;color:${BRAND.muted};text-transform:uppercase;">Service</th>
        <th align="right" style="padding:10px 14px;font-size:11px;letter-spacing:1px;color:${BRAND.muted};text-transform:uppercase;">Cost</th>
        <th align="right" style="padding:10px 14px;font-size:11px;letter-spacing:1px;color:${BRAND.muted};text-transform:uppercase;">Duration</th>
      </tr>
      ${servicesRows}
    </table>`
    : '';

  const step = (n, title, desc) => `
    <tr>
      <td width="44" valign="top" style="padding:8px 0;">
        <table cellpadding="0" cellspacing="0" role="presentation"><tr>
          <td width="30" height="30" align="center" style="background:${BRAND.accent};border-radius:15px;color:#ffffff;font-size:14px;font-weight:bold;">${n}</td>
        </tr></table>
      </td>
      <td valign="top" style="padding:8px 0;font-size:14px;line-height:1.5;color:${BRAND.text};">
        <b>${title}</b><br/><span style="color:${BRAND.muted};">${desc}</span>
      </td>
    </tr>`;

  const pill = (title, desc) => `
    <td width="33%" valign="top" style="padding:0 6px;">
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:${BRAND.accentSoft};border-radius:8px;">
        <tr><td style="padding:14px 12px;font-size:13px;line-height:1.5;color:${BRAND.text};">
          <b style="color:${BRAND.primary};">${title}</b><br/><span style="color:${BRAND.muted};">${desc}</span>
        </td></tr>
      </table>
    </td>`;

  // ───────── email body (header and footer come from renderLayout) ─────────
  const bodyHtml = `
    <p style="margin:0 0 20px;">Your seller account has been created. Use the details below to sign in and get started.</p>

    <!-- credentials card -->
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:${BRAND.accentSoft};border-radius:10px;border-left:5px solid ${BRAND.accent};">
      <tr><td style="padding:18px 22px;">
        <p style="margin:0;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${BRAND.muted};">Email</p>
        <p style="margin:2px 0 14px;font-size:16px;font-weight:bold;color:${BRAND.primary};">${escapeHtml(email)}</p>
        <p style="margin:0;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:${BRAND.muted};">Temporary password</p>
        <p style="margin:4px 0 0;">
          <span style="display:inline-block;font-family:Consolas,'Courier New',monospace;font-size:18px;letter-spacing:1px;background:#ffffff;border:1px dashed ${BRAND.accent};border-radius:6px;padding:6px 14px;color:${BRAND.primary};">${escapeHtml(password)}</span>
        </p>
      </td></tr>
    </table>

    <!-- button -->
    <table cellpadding="0" cellspacing="0" role="presentation" style="margin:26px 0 8px;">
      <tr><td style="background:${BRAND.accent};border-radius:8px;">
        <a href="${escapeHtml(loginUrl)}" style="display:inline-block;padding:14px 38px;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;">Sign in to your account &rarr;</a>
      </td></tr>
    </table>
    <p style="margin:0;font-size:12px;color:${BRAND.muted};">Button not working? Copy this link: <a href="${escapeHtml(loginUrl)}" style="color:${BRAND.accent};">${escapeHtml(loginUrl)}</a></p>

    ${servicesBlock}

    <!-- next steps -->
    <h2 style="margin:32px 0 8px;font-size:18px;color:${BRAND.primary};">What happens next</h2>
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
      ${step(1, 'Change your password', 'You will be asked to set a new password when you first sign in.')}
      ${step(2, 'Accept the agreement', 'Review your services and terms, then accept to continue.')}
      ${step(3, 'Complete business details', 'Add your GST number, address and product categories.')}
      ${step(4, 'Upload your products', 'Download the sample CSV for your category and upload your catalog.')}
    </table>

    <!-- what we do -->
    <h2 style="margin:32px 0 12px;font-size:18px;color:${BRAND.primary};">How iSNAP helps you grow</h2>
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin:0 -6px;">
      <tr>
        ${pill('AI-Powered Onboarding', 'Launch on Amazon, Flipkart, Walmart and JioMart from one setup.')}
        ${pill('Marketplace Management', 'Catalog updates, pricing, inventory and sales analytics.')}
        ${pill('Digital Growth', 'Ads, SEO and campaigns with full reporting.')}
      </tr>
    </table>

    <!-- security note -->
    <p style="margin:30px 0 0;padding:12px 16px;background:#fff8e6;border-radius:8px;font-size:13px;line-height:1.5;color:#7a5b00;">
      <b>Keep it safe.</b> Do not share this password with anyone. iSNAP staff will never ask you for it.
    </p>`;

  const html = renderLayout({
    title: subject,
    preheader: 'Your iSNAP seller account is ready. Sign in with your temporary password.',
    heading: `Welcome aboard,<br/>${escapeHtml(businessName)}`,
    subheading: 'Join 200+ manufacturers growing on Amazon, Flipkart and more with iSNAP.',
    bodyHtml,
    logoSrc,
    heroSrc,
  });

  return { subject, text, html };
};