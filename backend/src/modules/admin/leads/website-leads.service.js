import { env } from "../../../config/env.js";
import { ApiError } from "../../../utils/ApiError.js";

const TIMEOUT_MS = 10_000;

// The website marks every lead it returns as sent and never returns it again.
// Leads are not saved in WMT yet, so take only one per call.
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
