import axios from "axios";
import { api } from "../../../../lib/axios";

// Seller onboarding uses its own HttpOnly session cookie, separate from staff auth.
export const onboardingClient = axios.create({
  baseURL: api.defaults.baseURL,
  withCredentials: true,
});
