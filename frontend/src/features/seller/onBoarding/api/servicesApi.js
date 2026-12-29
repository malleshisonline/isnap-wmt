import { onboardingClient } from "./onboardingClient";

const URL = "/seller-portal/onboarding/services";

// Service groups with their services, segments, marketplaces and pricing plans
export const getServices = async () => (await onboardingClient.get(URL)).data.data.groups;

export const saveServices = async (payload) => (await onboardingClient.put(URL, payload)).data.data;
