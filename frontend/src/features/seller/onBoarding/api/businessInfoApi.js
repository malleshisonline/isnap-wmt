import { onboardingClient } from "./onboardingClient";

const URL = "/seller-portal/onboarding"; // baseURL already ends with /api/v1
const SAVE_METHOD = "put"; // change to "post" or "put" to match your route

const sendBusiness = async (body) =>
  (await onboardingClient[SAVE_METHOD](`${URL}/business`, body)).data;

export const getOnboardingSession = async () =>
  (await onboardingClient.get(`${URL}/me`)).data.data;

export const saveBusinessDraft = (values) => sendBusiness(values);

export const submitBusiness = () => sendBusiness({ submit: true });
