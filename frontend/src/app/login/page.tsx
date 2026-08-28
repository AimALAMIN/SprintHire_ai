"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { apiUrl } from "@/lib/api";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { User, Lock, ArrowRight, Briefcase, GraduationCap, Loader2, CheckCircle2, Eye, EyeOff } from "lucide-react";

export default function LoginPage() {
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<"student" | "company">("student");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const router = useRouter();

  const normalizeEmail = (input: string) => {
    const trimmed = input.trim().toLowerCase();
    if (trimmed.includes("@")) {
      return trimmed;
    }
    return `${trimmed}@sprinthire.com`;
  };

  const syncProfileAndRedirect = async (token: string, selectedRole: string, emailStr?: string) => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem("sprinthire_token", token);
        localStorage.setItem("sprinthire_email", emailStr || normalizeEmail(usernameOrEmail));
        localStorage.setItem("sprinthire_role", selectedRole);
      }

      try {
        await supabase.auth.setSession({ access_token: token, refresh_token: token });
      } catch (sbSetErr) {
        console.warn("[Auth] Supabase setSession error:", sbSetErr);
      }

      // Update role in backend
      try {
        await fetch(apiUrl("/api/auth/profile/"), {
          method: "PUT",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ role: selectedRole })
        });
      } catch (e) {
        console.warn("[Auth] Profile PUT error:", e);
      }

      const targetUrl = selectedRole === "company" ? "/company/info" : "/student/profile";
      window.location.href = targetUrl;
    } catch (e) {
      console.error("[Login] Profile sync error:", e);
      window.location.href = selectedRole === "company" ? "/company/info" : "/student/profile";
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    const email = normalizeEmail(usernameOrEmail);

    if (!usernameOrEmail.trim() || !password) {
      setError("Please enter both username/email and password.");
      setLoading(false);
      return;
    }

    try {
      if (authMode === "signin") {
        // --- 1. ATTEMPT SIGN IN VIA SUPABASE ---
        let sessionToken: string | null = null;

        try {
          const { data, error: signInError } = await supabase.auth.signInWithPassword({
            email,
            password
          });

          if (!signInError && data?.session?.access_token) {
            sessionToken = data.session.access_token;
          }
        } catch (sbErr) {
          console.warn("[Auth] Supabase client auth warning:", sbErr);
        }

        // --- 2. FALLBACK TO DIRECT BACKEND AUTH (if Supabase client key is invalid) ---
        if (!sessionToken) {
          const backendRes = await fetch(apiUrl("/api/auth/login/"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username: usernameOrEmail.trim(),
              password: password,
              role: role
            })
          });

          if (backendRes.ok) {
            const data = await backendRes.json();
            sessionToken = data.access_token;
          } else {
            const errData = await backendRes.json().catch(() => ({}));
            throw new Error(errData.error || "Invalid username or password.");
          }
        }

        if (sessionToken) {
          setMessage("Login successful! Redirecting...");
          await syncProfileAndRedirect(sessionToken, role);
        } else {
          throw new Error("Invalid username or password.");
        }

      } else {
        // --- 1. ATTEMPT SIGN UP VIA SUPABASE ---
        let sessionToken: string | null = null;

        try {
          const { data, error: signUpError } = await supabase.auth.signUp({
            email,
            password,
            options: {
              data: { role: role, username: usernameOrEmail.trim() }
            }
          });

          if (!signUpError && data?.session?.access_token) {
            sessionToken = data.session.access_token;
          }
        } catch (sbErr) {
          console.warn("[Auth] Supabase client signup warning:", sbErr);
        }

        // --- 2. FALLBACK TO DIRECT BACKEND SIGNUP ---
        if (!sessionToken) {
          const backendRes = await fetch(apiUrl("/api/auth/signup/"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username: usernameOrEmail.trim(),
              password: password,
              role: role
            })
          });

          if (backendRes.ok) {
            const data = await backendRes.json();
            sessionToken = data.access_token;
          } else {
            const errData = await backendRes.json().catch(() => ({}));
            throw new Error(errData.error || "Failed to create account.");
          }
        }

        if (sessionToken) {
          setMessage("Account created successfully! Redirecting...");
          await syncProfileAndRedirect(sessionToken, role);
        } else {
          setMessage("Account created! You can now sign in.");
          setAuthMode("signin");
        }
      }
    } catch (err: any) {
      setError(err.message || "Authentication failed. Please verify your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/student/profile`,
        queryParams: {
          prompt: 'select_account',
        },
      }
    });

    if (error) {
      setError(error.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4 font-sans text-slate-900">
      <div className="w-full max-w-md">
        
        {/* Header Branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center p-5 bg-white rounded-2xl mb-5 shadow-sm border border-slate-100">
            <Image 
              src="/main-logo.png" 
              alt="SprintHire" 
              width={360} 
              height={90} 
              className="h-20 w-auto object-contain"
              priority
            />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            {authMode === "signin" ? "Welcome back to SprintHire" : "Create your SprintHire Account"}
          </h1>
          <p className="text-sm text-slate-500 font-medium mt-1">
            {authMode === "signin" ? "Sign in with your username or email" : "Start your AI interview preparation journey"}
          </p>
        </div>

        {/* Card Container */}
        <div className="bg-white border border-slate-200 rounded-2xl p-7 shadow-lg">

          {/* Mode Tabs (Sign In / Sign Up) */}
          <div className="flex bg-slate-100 p-1 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => { setAuthMode("signin"); setError(null); setMessage(null); }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                authMode === "signin" 
                  ? "bg-white text-blue-600 shadow-xs" 
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode("signup"); setError(null); setMessage(null); }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                authMode === "signup" 
                  ? "bg-white text-blue-600 shadow-xs" 
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Role Toggle */}
          <div className="mb-5">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              Select Role
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRole("student")}
                className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-xl border transition-all ${
                  role === "student" 
                    ? "border-blue-600 bg-blue-50/50 text-blue-700 font-extrabold" 
                    : "border-slate-200 text-slate-600 hover:border-slate-300 bg-white"
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                Student
              </button>
              <button
                type="button"
                onClick={() => setRole("company")}
                className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-xl border transition-all ${
                  role === "company" 
                    ? "border-blue-600 bg-blue-50/50 text-blue-700 font-extrabold" 
                    : "border-slate-200 text-slate-600 hover:border-slate-300 bg-white"
                }`}
              >
                <Briefcase className="w-4 h-4" />
                Company
              </button>
            </div>
          </div>

          {/* Auth Form */}
          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Username or Email
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                  <User className="h-4 w-4" />
                </div>
                <input
                  type="text"
                  value={usernameOrEmail}
                  onChange={(e) => setUsernameOrEmail(e.target.value)}
                  className="block w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all text-sm font-medium"
                  placeholder="admin or user@domain.com"
                  required
                  autoComplete="username"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-11 py-2.5 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all text-sm font-medium"
                  placeholder="••••••••"
                  required
                  autoComplete={authMode === "signin" ? "current-password" : "new-password"}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                  tabIndex={-1}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5">
                <div className="w-1.5 h-1.5 rounded-full bg-red-600 mt-1.5 flex-shrink-0"></div>
                <p className="text-xs text-red-700 font-medium leading-relaxed">{error}</p>
              </div>
            )}
            
            {message && !error && (
              <div className="p-3 bg-green-50 border border-green-200 rounded-xl flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />
                <p className="text-xs text-green-700 font-medium">{message}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center items-center space-x-2 py-3 px-4 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed group shadow-sm hover:shadow mt-4 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Authenticating...</span>
                </>
              ) : (
                <>
                  <span>{authMode === "signin" ? "Sign In" : "Create Account"}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          {/* Social Divider */}
          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200"></div>
              </div>
              <div className="relative flex justify-center text-xs uppercase tracking-wider font-bold">
                <span className="px-3 bg-white text-slate-400">
                  Or continue with
                </span>
              </div>
            </div>

            <div className="mt-4">
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="w-full flex justify-center items-center space-x-2 py-2.5 px-4 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-200 transition-all shadow-2xs cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="currentColor" d="M21.35,11.1H12.18V13.83H18.69C18.36,17.64 15.19,19.27 12.19,19.27C8.36,19.27 5,16.25 5,12C5,7.9 8.2,4.73 12.2,4.73C15.29,4.73 17.1,6.7 17.1,6.7L19,4.72C19,4.72 16.56,2 12.1,2C6.42,2 2.03,6.8 2.03,12C2.03,17.05 6.16,22 12.25,22C17.6,22 21.5,18.33 21.5,12.91C21.5,11.76 21.35,11.1 21.35,11.1V11.1Z" />
                </svg>
                <span>Google</span>
              </button>
            </div>
          </div>

        </div>

        {/* Footer */}
        <p className="text-center text-xs text-slate-400 mt-6">
          SprintHire &copy; 2026. Empowering candidates with AI.
        </p>

      </div>
    </div>
  );
}
