import { api } from "../../../../lib/axios"; // adjust to your folder depth
import { verifyResponseSchema } from "../schemas/onboardingSchema";

const URL = "/seller-portal/onboarding";

export const verifyInviteToken = async (token) =>
  verifyResponseSchema.parse((await api.post(`${URL}/session`, { token })).data);
