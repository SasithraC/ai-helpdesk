export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1";
const API_ORIGIN = new URL(API_BASE).origin; // http://127.0.0.1:8000

// Where the login is saved in the browser
export const TOKEN_KEY = "helpdesk_jwt_token";
export const USER_KEY = "helpdesk_user_profile";

function buildUrl(endpoint: string): string {
  if (endpoint.startsWith("http")) return endpoint;
  // HATEOAS links from the backend already include /api/v1 (e.g. "/api/v1/tickets/INC-1001")
  if (endpoint.startsWith("/api/")) return `${API_ORIGIN}${endpoint}`;
  return `${API_BASE}${endpoint}`;
}

export async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = buildUrl(endpoint);
  const headers = new Headers(options.headers || {});

  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  // Send the JWT token with every request so the backend knows who is logged in
  const token = typeof window !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null;
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(url, {
    ...options,
    headers,
  });

  // Token missing or expired -> clear the login and go back to the login screen
  if (response.status === 401 && token) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.location.reload();
  }

  if (!response.ok) {
    let errorDetail: any = `HTTP ${response.status} ${response.statusText}`;
    try {
      const errJson = await response.json();
      if (errJson.detail) errorDetail = errJson.detail;
    } catch {
      // fallback to status text
    }
    // FastAPI validation errors (422) come as a list: [{ loc, msg }, ...]
    if (Array.isArray(errorDetail)) {
      errorDetail = errorDetail.map((e: any) => `${e.loc?.slice(-1)[0]}: ${e.msg}`).join(", ");
    }
    throw new Error(errorDetail);
  }

  // 204 No Content (e.g. DELETE) has no body to parse
  if (response.status === 204) return undefined as T;
  return response.json();
}
