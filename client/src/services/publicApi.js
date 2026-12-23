import axios from "axios";

/** Unauthenticated client for public Voice-over links (no 401 → login redirect). */
const publicApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 20000,
});

export default publicApi;
