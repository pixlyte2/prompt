import axios from "axios";
import { normalizeRoles, primaryRole } from "./roles";

/**
 * Axios instance
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 20000
});

/**
 * Automatically attach token to every request
 */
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

/**
 * Auth helpers
 */
export const saveAuth = (token, roleOrRoles, user, rolesArg) => {
  localStorage.setItem("token", token);

  const roles = normalizeRoles(
    rolesArg ??
      (Array.isArray(roleOrRoles) ? roleOrRoles : null) ??
      (roleOrRoles ? [roleOrRoles] : [])
  );
  const role = primaryRole(roles);

  localStorage.setItem("role", role);
  localStorage.setItem("roles", JSON.stringify(roles));
  if (user) localStorage.setItem("user", JSON.stringify(user));
};

export const getToken = () => localStorage.getItem("token");

/** Primary (highest-privilege) role — kept for backward compatibility. */
export const getRole = () => localStorage.getItem("role");

/** All roles for the signed-in user. */
export const getRoles = () => {
  const raw = localStorage.getItem("roles");
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return normalizeRoles(parsed);
    } catch {
      /* fall through */
    }
  }
  const role = localStorage.getItem("role");
  return role ? [role] : [];
};

export const hasRole = (...check) => {
  const allowed = check.flat();
  return getRoles().some((r) => allowed.includes(r));
};

export const getUser = () => {
  const user = localStorage.getItem("user");
  return user ? JSON.parse(user) : null;
};

export const logout = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("role");
  localStorage.removeItem("roles");
  localStorage.removeItem("user");
};

export default api;
