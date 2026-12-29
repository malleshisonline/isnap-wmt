import { agreementResponseSchema } from "../schemas/agreementSchema";
import { onboardingClient } from "./onboardingClient";

const URL = "/seller-portal/onboarding/agreement";

export const getAgreement = async () =>
  agreementResponseSchema.parse((await onboardingClient.get(URL)).data.data);

export const sendSigningCode = async () =>
  (await onboardingClient.post(`${URL}/otp`)).data;

export const signAgreement = async (payload) =>
  (await onboardingClient.post(`${URL}/sign`, payload)).data.data;

// Sends the PDF scan with the same details as online signing
export const uploadSignedAgreement = async (payload) => {
  const form = new FormData();
  Object.entries(payload).forEach(([key, value]) => form.append(key, value));
  return (await onboardingClient.post(`${URL}/upload`, form)).data.data;
};

// A plain link can't send the Authorization header, so fetch the file first
export const downloadAgreement = async () => {
  const { data } = await onboardingClient.get(`${URL}/download`, { responseType: "blob" });
  const link = document.createElement("a");
  link.href = window.URL.createObjectURL(data);
  link.download = "isnap-agreement.pdf";
  link.click();
  window.URL.revokeObjectURL(link.href);
};
