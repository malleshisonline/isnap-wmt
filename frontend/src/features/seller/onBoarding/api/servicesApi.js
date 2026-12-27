import { onboardingClient } from "./onboardingClient";

// Change these to match your backend routes (baseURL already ends with /api/v1)
const CATALOG_URL = "/seller-portal/onboarding/services/catalog";
const SAVE_URL = "/seller-portal/onboarding/services";

export const getCatalog = async () => {
  const body = (await onboardingClient.get(CATALOG_URL)).data;
  return body.data?.groups ?? body.groups ?? [];
};

export const saveServices = async (payload) =>
  (await onboardingClient.put(SAVE_URL, payload)).data;
