import { fetchWithTimeout as fetch, SESSION_EXPIRED_MESSAGE } from "../../shared/api/client-fetch.ts";
export async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...options });
  const result = await response.json();
  if (response.status === 401) throw new Error(SESSION_EXPIRED_MESSAGE);
  if (!response.ok) throw new Error(result.error?.details?.[0]?.message ?? result.error?.message ?? "Request failed.");
  return result.data;
}

export function postJson(body: unknown): RequestInit {
  return { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
}
