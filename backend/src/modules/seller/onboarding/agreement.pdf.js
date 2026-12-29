// Turns an agreement into a PDF
import Handlebars from "handlebars";
import puppeteer from "puppeteer";

const escape = (value) => Handlebars.escapeExpression(value ?? "");

const onlineRecord = (a) => `
  <section style="margin-top:28px;padding-top:14px;border-top:1px solid #cbd5cc;font:11pt Arial,sans-serif;break-inside:avoid">
    <h2>Electronic acceptance record</h2>
    <p>Accepted electronically by: ${escape(a.signerName)}</p>
    <p>Date (UTC): ${a.signedAt.toISOString()}</p>
    <p>Verified by email OTP. Agreement ID: ${escape(a.id)}</p>
    <p>Content SHA-256: ${escape(a.contentHash)}</p>
  </section>`;

// The ID lets staff match a scanned copy to the right version of the agreement
const paperSignature = (a) => `
  <section style="margin-top:28px;padding-top:14px;border-top:1px solid #cbd5cc;font:11pt Arial,sans-serif;break-inside:avoid">
    <h2>Signature (only when signing on paper)</h2>
    <p>If you sign on paper, complete this section instead of using the one-time code.</p>
    <p style="margin-top:44px">Seller signature and stamp: ______________________________</p>
    <p style="margin-top:24px">Full name: ______________________________</p>
    <p style="margin-top:24px">Date: ______________________________</p>
    <p>Agreement ID: ${escape(a.id)}</p>
  </section>`;

export function agreementHtml(agreement) {
  const html = /^\s*<!doctype html\b/i.test(agreement.content)
    ? agreement.content
    : `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4;margin:18mm}body{font:11pt Arial,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body>${escape(agreement.content)}</body></html>`;
  const section = agreement.status === "SIGNED" ? onlineRecord(agreement) : paperSignature(agreement);
  const end = html.includes("</main>") ? "</main>" : "</body>";
  // A function, so "$" in a name is never treated as a replacement pattern
  return html.replace(end, () => `${section}${end}`);
}

// Uses puppeteer's own Chrome, or the Chrome installed on the computer when that is missing
const launchBrowser = () =>
  puppeteer.launch({ headless: true }).catch((err) =>
    puppeteer.launch({ headless: true, channel: "chrome" }).catch(() => {
      throw err;
    }));

export async function createPdf(agreement) {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.setContent(agreementHtml(agreement), { waitUntil: "load" });
    return Buffer.from(
      await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true }),
    );
  } finally {
    await browser.close();
  }
}
