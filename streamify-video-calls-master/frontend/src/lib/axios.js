import axios from "axios";

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const BASE_URL = configuredApiUrl
  ? `${configuredApiUrl.replace(/\/api\/?$/, "").replace(/\/$/, "")}/api`
  : import.meta.env.DEV
    ? "http://localhost:5001/api"
    : "/api";

export const axiosInstance = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  timeout: 15_000,
});
