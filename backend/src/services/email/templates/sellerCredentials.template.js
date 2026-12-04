const logoCid = "isnap-logo@isnap";

const escapeHtml = (s = "") =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );

const formatINR = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(n));

// ───────── Change these to match isnap.in ─────────
const BRAND = {
  primary: "#0f2a24", // dark header / headings
  accent: "#1fa971", // buttons, step numbers, highlights
  accentSoft: "#e8f6ef", // light tint behind cards
  text: "#222222",
  muted: "#6b7280",
  border: "#e5e7eb",
  page: "#f3f5f4",
};

const SITE = {
  url: "https://www.isnap.in",
  tagline: "AI-Powered eCommerce Growth Partner",
  phone: "+91 9052640916",
  email: "support@isnap.in",
  address:
    "HiTech City, Plot no. 90/3, Phase 3, Kavurihills, Madhapur, Hyderabad, Telangana 500081",
  facebook: "https://www.facebook.com/isnap.in",
  instagram: "https://www.instagram.com/isnap_ecommerce/",
  linkedin: "https://www.linkedin.com/company/isnap-online-private-limited/",
  privacy: "https://www.isnap.in/privacy-policy",
  terms: "https://www.isnap.in/terms-and-conditions",
};

export const sellerCredentialsTemplate = ({
  businessName,
  email,
  password,
  loginUrl,
  services = [], // [{ name, cost, durationDays }]
  logoUrl = `cid:${logoCid}`,
  heroUrl = process.env.EMAIL_HERO_URL, // background image, 1200x440 JPG
}) => {
  const subject = "Welcome to iSNAP: your seller account is ready";
  const year = new Date().getFullYear();

  // ───────── plain-text version ─────────
  const servicesText = services.length
    ? "\nYour services:\n" +
      services
        .map((s) => `- ${s.name}: ${formatINR(s.cost)}, ${s.durationDays} days`)
        .join("\n") +
      "\n"
    : "";

  const text =
    `Hello ${businessName},\n\n` +
    `Welcome to iSNAP, your ${SITE.tagline}. Your seller account has been created.\n\n` +
    `Login: ${loginUrl}\nEmail: ${email}\nTemporary password: ${password}\n` +
    servicesText +
    `\nNext steps:\n1. Sign in and change your temporary password\n` +
    `2. Review and accept the service agreement\n3. Complete your business details\n4. Upload your products\n\n` +
    `Need help? ${SITE.email} | ${SITE.phone}\n\nTeam iSNAP\n${SITE.url}`;

  // ───────── building blocks ─────────
  const logo = logoUrl
    ? `<img src="${logoUrl}" alt="iSNAP" height="44" style="display:block;border:0;height:44px;width:auto;" />`
    : `<span style="font-size:26px;font-weight:bold;color:#ffffff;letter-spacing:1px;">iSNAP</span>`;

  const heroContent = `
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
      <tr><td style="padding:28px 36px 0;">${logo}</td></tr>
      <tr><td style="padding:38px 36px 40px;">
        <p style="margin:0 0 8px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${BRAND.accent};font-weight:bold;">
          ${escapeHtml(SITE.tagline)}
        </p>
        <h1 style="margin:0 0 10px;font-size:30px;line-height:1.25;color:#ffffff;font-family:Arial,Helvetica,sans-serif;">
          Welcome aboard,<br/>${escapeHtml(businessName)}
        </h1>
        <p style="margin:0;font-size:15px;line-height:1.6;color:#d9e4e0;">
          Join 200+ manufacturers growing on Amazon, Flipkart and more with iSNAP.
        </p>
      </td></tr>
    </table>`;

  // Background image with a solid-color fallback. The VML block makes it work in Outlook desktop.
  const hero = `
    <!--[if mso]>
    <v:rect xmlns:v="urn:schemas-microsoft-com:vml" fill="true" stroke="false" style="width:600px;height:260px;">
      <v:fill type="frame" ${heroUrl ? `src="${heroUrl}"` : ""} color="${BRAND.primary}" />
      <v:textbox inset="0,0,0,0">
    <![endif]-->
    <div style="background-color:${BRAND.primary};${heroUrl ? `background-image:url('${heroUrl}');background-size:cover;background-position:center;` : ""}">
      ${heroContent}
    </div>
    <!--[if mso]></v:textbox></v:rect><![endif]-->`;

  const servicesRows = services
    .map(
      (s) => `
    <tr>
      <td style="padding:12px 14px;border-top:1px solid ${BRAND.border};font-size:14px;color:${BRAND.text};">${escapeHtml(s.name)}</td>
      <td align="right" style="padding:12px 14px;border-top:1px solid ${BRAND.border};font-size:14px;color:${BRAND.text};white-space:nowrap;">${formatINR(s.cost)}</td>
      <td align="right" style="padding:12px 14px;border-top:1px solid ${BRAND.border};font-size:14px;color:${BRAND.text};white-space:nowrap;">${Number(s.durationDays)} days</td>
    </tr>`,
    )
    .join("");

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
    : "";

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

  // ───────── full html ─────────
  const html = `<!DOCTYPE html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
  <!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
</head>
<body style="margin:0;padding:0;background:${BRAND.page};font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    Your iSNAP seller account is ready. Sign in with your temporary password.
  </div>

  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:${BRAND.page};padding:24px 10px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" role="presentation" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;">

        <tr><td>${hero}</td></tr>

        <tr><td style="padding:34px 36px;color:${BRAND.text};font-size:15px;line-height:1.6;">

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
              <a href="${loginUrl}" style="display:inline-block;padding:14px 38px;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;">Sign in to your account &rarr;</a>
            </td></tr>
          </table>
          <p style="margin:0;font-size:12px;color:${BRAND.muted};">Button not working? Copy this link: <a href="${loginUrl}" style="color:${BRAND.accent};">${loginUrl}</a></p>

          ${servicesBlock}

          <!-- next steps -->
          <h2 style="margin:32px 0 8px;font-size:18px;color:${BRAND.primary};">What happens next</h2>
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
            ${step(1, "Change your password", "You will be asked to set a new password when you first sign in.")}
            ${step(2, "Accept the agreement", "Review your services and terms, then accept to continue.")}
            ${step(3, "Complete business details", "Add your GST number, address and product categories.")}
            ${step(4, "Upload your products", "Download the sample CSV for your category and upload your catalog.")}
          </table>

          <!-- what we do -->
          <h2 style="margin:32px 0 12px;font-size:18px;color:${BRAND.primary};">How iSNAP helps you grow</h2>
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin:0 -6px;">
            <tr>
              ${pill("AI-Powered Onboarding", "Launch on Amazon, Flipkart, Walmart and JioMart from one setup.")}
              ${pill("Marketplace Management", "Catalog updates, pricing, inventory and sales analytics.")}
              ${pill("Digital Growth", "Ads, SEO and campaigns with full reporting.")}
            </tr>
          </table>

          <!-- security note -->
          <p style="margin:30px 0 0;padding:12px 16px;background:#fff8e6;border-radius:8px;font-size:13px;line-height:1.5;color:#7a5b00;">
            <b>Keep it safe.</b> Do not share this password with anyone. iSNAP staff will never ask you for it.
          </p>
        </td></tr>

        <!-- footer -->
        <tr><td style="background:${BRAND.primary};padding:28px 36px;color:#c7d6d1;font-size:12px;line-height:1.7;">
          <p style="margin:0 0 6px;font-size:14px;font-weight:bold;color:#ffffff;">Need help? We are here.</p>
          <p style="margin:0 0 14px;">
            <a href="mailto:${SITE.email}" style="color:${BRAND.accent};text-decoration:none;">${SITE.email}</a>
            &nbsp;|&nbsp; ${escapeHtml(SITE.phone)}
          </p>
          <p style="margin:0 0 14px;">${escapeHtml(SITE.address)}</p>
          <p style="margin:0 0 14px;">
            <a href="${SITE.facebook}" style="color:#ffffff;text-decoration:none;">Facebook</a> &nbsp;&middot;&nbsp;
            <a href="${SITE.instagram}" style="color:#ffffff;text-decoration:none;">Instagram</a> &nbsp;&middot;&nbsp;
            <a href="${SITE.linkedin}" style="color:#ffffff;text-decoration:none;">LinkedIn</a>
          </p>
          <p style="margin:0;font-size:11px;color:#8fa59e;">
            &copy; ${year} iSNAP. All rights reserved. &nbsp;
            <a href="${SITE.privacy}" style="color:#8fa59e;">Privacy Policy</a> &middot;
            <a href="${SITE.terms}" style="color:#8fa59e;">Terms &amp; Conditions</a><br/>
            This is an automated message. If you were not expecting it, please contact us.
          </p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
};
