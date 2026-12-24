import axios from "axios";
import { api } from "../../../../lib/axios";

export const TOKEN_KEY = "onboardingToken";

// A separate client, so staff auth interceptors never touch seller requests
export const onboardingClient = axios.create({ baseURL: api.defaults.baseURL });

onboardingClient.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
