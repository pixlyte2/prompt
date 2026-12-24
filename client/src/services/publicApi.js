import axios from "axios";

/** Unauthenticated client for public Voice-over links (no 401 → login redirect). */
const publicApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 20000,
  // Prefer network over any intermediate/browser cache for daily revisits.
  headers: {
    "Cache-Control": "no-cache",
    Pragma: "no-cache",
  },
});

publicApi.interceptors.request.use((config) => {
  const method = String(config.method || "get").toLowerCase();
  if (method === "get" || method === "head") {
    config.params = {
      ...(config.params || {}),
      // Cache-buster so browsers/CDNs cannot reuse a previous response.
      _ts: Date.now(),
    };
  }
  return config;
});

export default publicApi;
