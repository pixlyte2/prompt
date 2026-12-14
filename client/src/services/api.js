import axios from "axios";
import { getCache, setCache, clearCache, clearCacheByPrefix } from "../utils/cache";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 20000
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("role");
      localStorage.removeItem("roles");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

const GET_CACHE_TTL_MS = {
  "/dashboard": 60_000,
};

const cachedGet = async (url) => {
  const cached = getCache(url);
  if (cached) return { data: cached };

  const response = await api.get(url);
  setCache(url, response.data, GET_CACHE_TTL_MS[url] ?? 900_000);
  return response;
};

const cachedApi = {
  get: cachedGet,
  post: async (url, data, config) => {
    const response = await api.post(url, data, config);
    const prefix = url.split('?')[0].split('/')[1];
    clearCacheByPrefix(`/${prefix}`);
    clearCache("/dashboard");
    return response;
  },
  put: async (url, data, config) => {
    const response = await api.put(url, data, config);
    const prefix = url.split('?')[0].split('/')[1];
    clearCacheByPrefix(`/${prefix}`);
    clearCache("/dashboard");
    return response;
  },
  delete: async (url, config) => {
    const response = await api.delete(url, config);
    const prefix = url.split('?')[0].split('/')[1];
    clearCacheByPrefix(`/${prefix}`);
    clearCache("/dashboard");
    return response;
  }
};

export const saveAuth = (token, role, _user, roles) => {
  localStorage.setItem("token", token);
  localStorage.setItem("role", role);
  if (roles?.length) {
    localStorage.setItem("roles", JSON.stringify(roles));
  }
};

export const getToken = () => localStorage.getItem("token");
export const getRole = () => localStorage.getItem("role");

export const logout = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("role");
  localStorage.removeItem("roles");
};

export default cachedApi;
/** Same axios instance (auth interceptors); use for blobs, FormData uploads, or non-cached requests */
export { api as httpClient };
