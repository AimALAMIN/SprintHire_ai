"use client";

import { useState } from "react";
import { loginApi, signupApi } from "@/lib/auth";
import Image from "next/image";
import {
  User,
  Mail,
  Lock,
  ArrowRight,
  Briefcase,
  GraduationCap,
  Loader2,
  CheckCircle2,
  Eye,
  EyeOff,
  Sparkles
} from "lucide-react";

export default function LoginPage() {
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [role, setRole] = useState<"student" | "company">("student");

  // Form fields
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Status state
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (authMode === "signin") {
        if (!usernameOrEmail.trim() || !password) {
          setError("Please enter your username/email and password.");
          setLoading(false);
          return;
        }

        const session = await loginApi({
          username: usernameOrEmail.trim(),
          password,
          role
        });

        setMessage("Sign in successful! Redirecting...");
        const targetRole = session.user.role || role;
        setTimeout(() => {
          window.location.href = targetRole === "company" ? "/company/info" : "/student/profile";
        }, 300);

      } else {
        // Sign up mode
        const cleanUsername = username.trim();
        const cleanEmail = email.trim();
        const cleanFullName = fullName.trim();

        if (!cleanUsername) {
          setError("Username is required.");
          setLoading(false);
          return;
        }

        if (!password || password.length < 6) {
          setError("Password must be at least 6 characters long.");
          setLoading(false);
          return;
        }

        const session = await signupApi({
          username: cleanUsername,
          email: cleanEmail || undefined,
          password,
          role,
          full_name: cleanFullName || undefined
        });

        setMessage("Account created successfully! Redirecting...");
        setTimeout(() => {
          window.location.href = role === "company" ? "/company/info" : "/student/profile";
        }, 300);
      }
    } catch (err: any) {
      console.error("[Auth Error]", err);
      setError(err.message || "Authentication failed. Please verify your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-b from-slate-50 via-slate-100 to-blue-50/30 flex flex-col justify-center items-center p-4 font-sans text-slate-900">
      <div className="w-full max-w-md">
        
        {/* Header Branding */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center p-4 bg-white rounded-2xl mb-4 shadow-xs border border-slate-200/80 hover:shadow-md transition-shadow">
            <Image 
              src="/main-logo.png" 
              alt="SprintHire" 
              width={320} 
              height={80} 
              className="h-16 w-auto object-contain"
              priority
            />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            {authMode === "signin" ? "Welcome back to SprintHire" : "Create your SprintHire Account"}
          </h1>
          <p className="text-sm text-slate-500 font-medium mt-1">
            {authMode === "signin" 
              ? "Sign in with your username or email" 
              : "Start your AI-powered interview preparation & hiring journey"}
          </p>
        </div>

        {/* Card Container */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-7 shadow-xl shadow-slate-200/40">

          {/* Mode Tabs (Sign In / Sign Up) */}
          <div className="flex bg-slate-100 p-1 rounded-xl mb-5">
            <button
              type="button"
              onClick={() => { setAuthMode("signin"); setError(null); setMessage(null); }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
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
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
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
              I am a
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRole("student")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                  role === "student" 
                    ? "border-blue-600 bg-blue-50 text-blue-700 font-extrabold shadow-2xs" 
                    : "border-slate-200 text-slate-600 hover:border-slate-300 bg-white"
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                Student / Candidate
              </button>
              <button
                type="button"
                onClick={() => setRole("company")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                  role === "company" 
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700 font-extrabold shadow-2xs" 
                    : "border-slate-200 text-slate-600 hover:border-slate-300 bg-white"
                }`}
              >
                <Briefcase className="w-4 h-4" />
                Company / Recruiter
              </button>
            </div>
          </div>

          {/* Auth Form */}
          <form onSubmit={handleAuth} className="space-y-4">
            
            {authMode === "signin" ? (
              /* SIGN IN FIELDS */
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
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
                    placeholder="Enter username or email"
                    required
                    autoComplete="username"
                  />
                </div>
              </div>
            ) : (
              /* SIGN UP FIELDS */
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Full Name
                  </label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="block w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all text-sm font-medium"
                      placeholder="e.g. Alex Johnson"
                      autoComplete="name"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Username <span className="text-red-500">*</span>
                  </label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                      <User className="h-4 w-4" />
                    </div>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="block w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all text-sm font-medium"
                      placeholder="e.g. alexjohnson"
                      required
                      autoComplete="username"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Email Address <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                      <Mail className="h-4 w-4" />
                    </div>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="block w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all text-sm font-medium"
                      placeholder="alex@example.com"
                      autoComplete="email"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Password Field */}
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                Password <span className="text-red-500">*</span>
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
                  minLength={6}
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

            {/* Error Banner */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 animate-in fade-in">
                <div className="w-1.5 h-1.5 rounded-full bg-red-600 mt-1.5 flex-shrink-0"></div>
                <p className="text-xs text-red-700 font-semibold leading-relaxed">{error}</p>
              </div>
            )}
            
            {/* Success Banner */}
            {message && !error && (
              <div className="p-3 bg-green-50 border border-green-200 rounded-xl flex items-center gap-2.5 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />
                <p className="text-xs text-green-700 font-semibold">{message}</p>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className={`w-full flex justify-center items-center space-x-2 py-3 px-4 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed group shadow-sm hover:shadow-md mt-4 cursor-pointer ${
                role === "company" 
                  ? "bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-600" 
                  : "bg-blue-600 hover:bg-blue-700 focus:ring-blue-600"
              }`}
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

        </div>

        {/* Footer */}
        <p className="text-center text-xs text-slate-400 mt-6">
          SprintHire &copy; 2026. Standalone Custom JWT Authentication System.
        </p>

      </div>
    </div>
  );
}
