import axios from "axios";

export const api=axios.create({
    baseURL:import.meta.env.Base_URL ?? "http://localhost:5000",
  withCredentials: true,
})