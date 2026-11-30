import { request, TOKEN_KEY, USER_KEY } from "./api_client";

export type UserRole = "EMPLOYEE" | "IT_AGENT";

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user_id: string;
  email: string;
  full_name: string;
  department: string;
  account_status: string;
  role: UserRole;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  department: string;
  account_status: string;
  mfa_enrolled: boolean;
  manager_email: string;
  role: UserRole;
}

export async function loginWithCredentials(email: string, password: string): Promise<LoginResponse> {
  const res = await request<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  if (typeof window !== "undefined") {
    localStorage.setItem(TOKEN_KEY, res.access_token);
    localStorage.setItem(USER_KEY, JSON.stringify(res));
  }

  return res;
}

export function getStoredUser(): LoginResponse | null {
  if (typeof window === "undefined") return null;
  const data = localStorage.getItem(USER_KEY);
  return data ? JSON.parse(data) : null;
}

export function logoutUser(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
}

// Asks the backend who the saved token belongs to. Fails (401) if the token has expired.
export async function fetchMeProfile(): Promise<UserProfile> {
  return request<UserProfile>("/auth/me");
}
