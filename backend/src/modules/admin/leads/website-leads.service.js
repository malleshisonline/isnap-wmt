import { env } from "../../../config/env.js";
import { ApiError } from "../../../utils/ApiError.js";
import { bulkCreateLeads } from "./lead.service.js";

const TIMEOUT_MS = 10_000;

// The website marks every lead it returns as sent and never returns it again.
// 100 is the most it allows per call.
const LEADS_PER_CALL = 100;

export const fetchWebsiteLeads = async () => {
  if (!env.websiteApiUrl || !env.websiteApiKey) {
    throw new ApiError(503, "Website leads are not configured. Set WEBSITE_API_URL and WEBSITE_API_KEY.");
  }

  const baseUrl = env.websiteApiUrl.replace(/\/+$/, "");
  let response;
  try {
    response = await fetch(`${baseUrl}/api/contacts?limit=${LEADS_PER_CALL}`, {
      headers: { Authorization: `Bearer ${env.websiteApiKey}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ApiError(502, "Could not reach the iSnap website.");
  }

  // Always 502, even when the website says 401: a 401 from WMT would log the user out.
  if (!response.ok) {
    throw new ApiError(502, `The iSnap website rejected the request (status ${response.status}).`);
  }

  try {
    return await response.json();
  } catch {
    throw new ApiError(502, "The iSnap website sent an invalid response.");
  }
};

// The website accepts phone numbers in any format; WMT stores Indian mobiles as +91XXXXXXXXXX.
const toWmtPhone = (value) => {
  const text = String(value ?? "").trim();
  const digits = text.replace(/\D/g, "");
  if (text.startsWith("+")) return `+${digits}`;
  const mobile = digits.match(/^(?:0|91)?([6-9]\d{9})$/);
  return mobile ? `+91${mobile[1]}` : digits;
};

// The website allows slightly longer text than WMT. Shorten it instead of losing the lead.
const cut = (value, max) => String(value ?? "").trim().slice(0, max);

const toImportData = (lead) => ({
  customerName: cut(lead.customerName, 100),
  phone: toWmtPhone(lead.phone),
  email: String(lead.email ?? ""),
  businessName: cut(lead.businessName, 150),
  businessType: cut(lead.businessType, 100),
  source: "WEBSITE",
  referredBy: cut(lead.referredBy, 100),
  details: cut(lead.details, 2000),
});

// bulkCreateLeads saves nothing if any row is bad. That suits a file the user can fix and
// upload again, but website leads come only once, so drop the bad rows and save the rest.
async function saveValidRows(rows, access) {
  const failures = [];
  let pending = rows;
  while (pending.length) {
    const result = await bulkCreateLeads(pending, access);
    if (result.failedCount === 0) return { savedCount: result.createdCount, failures };

    failures.push(...result.failures);
    const failed = new Set(result.failures.map((failure) => failure.rowNumber));
    pending = pending.filter((row) => !failed.has(row.rowNumber));
  }
  return { savedCount: 0, failures };
}

export async function syncWebsiteLeads(access) {
  const { leads, hasMore } = await fetchWebsiteLeads();
  if (!Array.isArray(leads)) {
    throw new ApiError(502, "The iSnap website sent an invalid response.");
  }

  const rows = leads.map((lead, index) => ({ rowNumber: index + 1, data: toImportData(lead) }));

  let saved;
  try {
    saved = await saveValidRows(rows, access);
  } catch (error) {
    // The website won't send these again, so hand them back to the user instead of losing them.
    console.error(`Website leads not saved: ${error.code ?? error.name}`);
    throw new ApiError(500, "Website leads were received but could not be saved.", { leads });
  }

  return {
    receivedCount: leads.length,
    savedCount: saved.savedCount,
    skipped: saved.failures.map(({ rowNumber, errors }) => ({
      lead: leads[rowNumber - 1],
      reasons: errors.map(({ field, message }) => `${field}: ${message}`),
    })),
    hasMore: Boolean(hasMore),
  };
}
