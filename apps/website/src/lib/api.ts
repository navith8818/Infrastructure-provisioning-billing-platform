const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export async function apiFetch(path: string, options?: RequestInit) {
  return fetch(`${API_URL}${path}`, options);
}

// import { apiFetch } from "@/lib/api";

// // Clean and simple — URL is managed in one place
// const res = await apiFetch("/api/users");