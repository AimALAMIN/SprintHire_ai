import { apiUrl } from "./api";

export interface AuthUser {
  id: number | string;
  username: string;
  email: string;
  role: "student" | "company";
  full_name?: string;
  profile_photo?: string | null;
  is_staff?: boolean;
}

export interface AuthSession {
  access_token: string;
  token_type?: string;
  user: AuthUser;
}

export interface LoginCredentials {
  email: string;
  password: string;
  username?: string;
  role?: "student" | "company";
}

export interface SignupData {
  email: string;
  password: string;
  username?: string;
  role: "student" | "company";
  full_name?: string;
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("sprinthire_token") || null;
}

export function getAuthUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("sprinthire_user");
    if (raw) return JSON.parse(raw) as AuthUser;
  } catch (e) {
    console.warn("[Auth] Failed to parse stored user", e);
  }

  // Fallback if individual fields stored
  const email = localStorage.getItem("sprinthire_email");
  const role = (localStorage.getItem("sprinthire_role") as "student" | "company") || "student";
  if (email) {
    return {
      id: "user",
      username: email.split("@")[0],
      email,
      role,
      full_name: email.split("@")[0]
    };
  }
  return null;
}

export function getAuthSession(): AuthSession | null {
  const token = getAuthToken();
  const user = getAuthUser();
  if (!token) return null;
  return {
    access_token: token,
    token_type: "bearer",
    user: user || {
      id: "user",
      username: "user",
      email: "",
      role: "student"
    }
  };
}

export function setAuthSession(token: string, user: AuthUser): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("sprinthire_token", token);
  localStorage.setItem("sprinthire_user", JSON.stringify(user));
  localStorage.setItem("sprinthire_email", user.email || "");
  localStorage.setItem("sprinthire_role", user.role || "student");
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("sprinthire_token");
  localStorage.removeItem("sprinthire_user");
  localStorage.removeItem("sprinthire_email");
  localStorage.removeItem("sprinthire_role");
}

export function logout(redirectUrl: string = "/login"): void {
  clearAuthSession();
  if (typeof window !== "undefined") {
    window.location.href = redirectUrl;
  }
}

export function authHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
  const token = getAuthToken();
  const headers: Record<string, string> = { ...extraHeaders };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

export async function loginApi(credentials: LoginCredentials): Promise<AuthSession> {
  const res = await fetch(apiUrl("/api/auth/login/"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(credentials)
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err: any = new Error(data.error || data.detail || "Invalid credentials.");
    err.code = data.code;
    err.data = data;
    throw err;
  }

  const session: AuthSession = {
    access_token: data.access_token,
    token_type: data.token_type || "bearer",
    user: data.user
  };

  setAuthSession(session.access_token, session.user);
  return session;
}

export async function signupApi(signupData: SignupData): Promise<AuthSession> {
  const res = await fetch(apiUrl("/api/auth/signup/"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(signupData)
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err: any = new Error(data.error || data.detail || "Failed to create account.");
    err.code = data.code;
    err.data = data;
    throw err;
  }

  const session: AuthSession = {
    access_token: data.access_token,
    token_type: data.token_type || "bearer",
    user: data.user
  };

  setAuthSession(session.access_token, session.user);
  return session;
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  const token = getAuthToken();
  if (!token) return null;

  try {
    const res = await fetch(apiUrl("/api/auth/me/"), {
      headers: authHeaders()
    });

    if (res.ok) {
      const data = await res.json();
      if (data.user) {
        setAuthSession(token, data.user);
        return data.user;
      }
    }
  } catch (e) {
    console.warn("[Auth] Failed to fetch current user", e);
  }
  return getAuthUser();
}
