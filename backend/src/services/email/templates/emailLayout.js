export const escapeHtml = (s = "") =>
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

export const BRAND = {
  primary: "#0f2a24",
  accent: "#1fa971",
  accentSoft: "#e8f6ef",
  text: "#222222",
  muted: "#6b7280",
  border: "#e5e7eb",
  page: "#f3f5f4",
};

export const SITE = {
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

export const LOGO_CID = "isnap-logo@isnap";

/**
 * logoSrc / heroSrc can be a public https URL or a "cid:..." reference
 * that matches an inline attachment.
 */
export const renderLayout = ({
  title,
  preheader = "",
  kicker = SITE.tagline,
  heading,
  subheading = "",
  bodyHtml,
  logoSrc,
  heroSrc,
}) => {
  const year = new Date().getFullYear();

  const logo = logoSrc
    ? `<img src="${logoSrc}" alt="iSNAP" height="44" style="display:block;border:0;height:44px;width:auto;" />`
    : `<span style="font-size:26px;font-weight:bold;color:#ffffff;letter-spacing:1px;">iSNAP</span>`;

  const heroContent = `
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
      <tr><td style="padding:28px 36px 0;">${logo}</td></tr>
      <tr><td style="padding:34px 36px 38px;">
        <p style="margin:0 0 8px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${BRAND.accent};font-weight:bold;">${escapeHtml(kicker)}</p>
        <h1 style="margin:0 0 10px;font-size:28px;line-height:1.25;color:#ffffff;font-family:Arial,Helvetica,sans-serif;">${heading}</h1>
        ${subheading ? `<p style="margin:0;font-size:15px;line-height:1.6;color:#d9e4e0;">${subheading}</p>` : ""}
      </td></tr>
    </table>`;

  const hero = `
    <!--[if mso]>
    <v:rect xmlns:v="urn:schemas-microsoft-com:vml" fill="true" stroke="false" style="width:600px;height:240px;">
      <v:fill type="frame" ${heroSrc ? `src="${heroSrc}"` : ""} color="${BRAND.primary}" />
      <v:textbox inset="0,0,0,0">
    <![endif]-->
    <div style="background-color:${BRAND.primary};${heroSrc ? `background-image:url('${heroSrc}');background-size:cover;background-position:center;` : ""}">
      ${heroContent}
    </div>
    <!--[if mso]></v:textbox></v:rect><![endif]-->`;

  return `<!DOCTYPE html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
</head>
<body style="margin:0;padding:0;background:${BRAND.page};font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>

  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:${BRAND.page};padding:24px 10px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" role="presentation" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;">
        <tr><td>${hero}</td></tr>

        <tr><td style="padding:34px 36px;color:${BRAND.text};font-size:15px;line-height:1.6;">
          ${bodyHtml}
        </td></tr>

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
            This is an automated message. Please do not reply to this email.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
};
