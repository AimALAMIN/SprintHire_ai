"use client";

import { useState } from "react";
import { loginApi, signupApi } from "@/lib/auth";
import Image from "next/image";
import Link from "next/link";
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
  AtSign,
  Sparkles,
  FileText,
  MessageSquare,
  BookOpen,
  TrendingUp,
  Rocket,
  ShieldCheck,
  Users,
  LogIn,
  UserPlus
} from "lucide-react";

export default function LoginPage() {
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [role, setRole] = useState<"student" | "company">("student");

  // Form fields
  const [signInIdentifier, setSignInIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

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
        const cleanIdentifier = signInIdentifier.trim();
        if (!cleanIdentifier || !password) {
          setError("Please enter your username or email and password.");
          setLoading(false);
          return;
        }

        const session = await loginApi({
          email: cleanIdentifier,
          username: cleanIdentifier,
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
        const cleanEmail = email.trim().toLowerCase();
        const cleanUsername = username.trim();

        // 1. Mandatory Email Check
        if (!cleanEmail) {
          setError("Email is required for creating your account.");
          setLoading(false);
          return;
        }

        if (!cleanEmail.includes("@") || !cleanEmail.includes(".")) {
          setError("Please enter a valid email address.");
          setLoading(false);
          return;
        }

        // 2. Mandatory Password Check
        if (!password || password.length < 6) {
          setError("Password must be at least 6 characters long.");
          setLoading(false);
          return;
        }

        // 3. Username for In-App Mentions
        if (!cleanUsername) {
          setError("Please enter a username for your in-app mentions & profile.");
          setLoading(false);
          return;
        }

        const session = await signupApi({
          email: cleanEmail,
          password,
          username: cleanUsername,
          role
        });

        setMessage("Account created successfully! Redirecting...");
        setTimeout(() => {
          window.location.href = role === "company" ? "/company/info" : "/student/profile";
        }, 300);
      }
    } catch (err: any) {
      console.error("[Auth Error]", err);
      const isAlreadyExists =
        err.code === "USER_ALREADY_EXISTS" ||
        (err.message &&
          (err.message.toLowerCase().includes("already") ||
            err.message.toLowerCase().includes("exists")));

      const isNotFound =
        err.code === "USER_NOT_FOUND" ||
        (err.message &&
          (err.message.toLowerCase().includes("no account") ||
            err.message.toLowerCase().includes("not found")));

      if (authMode === "signup" && isAlreadyExists) {
        const prefilledEmail = email.trim().toLowerCase();
        setAuthMode("signin");
        setSignInIdentifier(prefilledEmail);
        setError(null);
        setMessage("You already have an account with this email. Please enter your password to sign in.");
      } else if (authMode === "signin" && isNotFound) {
        const prefilledEmail = (err.data?.email || signInIdentifier).trim().toLowerCase();
        setAuthMode("signup");
        setEmail(prefilledEmail);
        if (!username && prefilledEmail.includes("@")) {
          const suggestedUsername = prefilledEmail.split("@")[0].replace(/[^a-zA-Z0-9_]/g, "");
          setUsername(suggestedUsername);
        }
        setError(null);
        setMessage("No account found with this email. Please set your username and password to create one!");
      } else {
        setError(err.message || "Authentication failed. Please verify your credentials.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen lg:max-h-screen bg-[#F4F7FB] flex flex-col justify-between font-sans text-slate-900 relative overflow-y-auto lg:overflow-hidden selection:bg-blue-500 selection:text-white">
      {/* Background Graphic Illustration */}
      <div
        className="absolute inset-0 z-0 bg-cover bg-no-repeat pointer-events-none opacity-95 transition-opacity duration-700"
        style={{
          backgroundImage: "url('/login_bg_blank.webp')",
          backgroundPosition: "center 35%",
          backgroundSize: "cover"
        }}
      />

      {/* Subtle overlay gradient to ensure high readability on all screens */}
      <div className="absolute inset-0 z-0 bg-gradient-to-r from-[#F4F7FB]/90 via-[#F4F7FB]/40 to-[#F4F7FB]/85 pointer-events-none lg:from-[#F4F7FB]/80 lg:via-transparent lg:to-[#F4F7FB]/70" />

      {/* Main Container */}
      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 py-3 lg:py-4 flex-1 flex flex-col justify-between">

        {/* Top Header Logo - Bigger & Prominent */}
        <div className="flex items-center gap-3 shrink-0 pt-0.5">
          <Link href="/" className="flex items-center group">
            <Image
              src="/main-logo.png"
              alt="SprintHire"
              width={340}
              height={120}
              className="h-24 sm:h-26 lg:h-28 w-auto object-contain group-hover:opacity-90 transition-opacity"
              priority
            />
          </Link>
        </div>

        {/* Content Section: Shifted slightly upwards for perfect viewport fit */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center my-auto -translate-y-1 lg:-translate-y-2 py-1 lg:py-0">

          {/* Left Column: Hero & Features */}
          <div className="lg:col-span-6 xl:col-span-6 space-y-5 lg:space-y-6 max-w-xl pt-2 lg:pt-4">

            {/* Title & Subtitle */}
            <div className="space-y-2">
              <h1 className="text-3xl sm:text-4xl lg:text-[40px] xl:text-[44px] font-extrabold text-slate-900 tracking-tight leading-[1.12]">
                Your Career Journey <br />
                <span className="text-blue-600">Starts Here.</span>
              </h1>
              <p className="text-sm sm:text-base text-slate-600 font-medium">
                Everything you need to learn, practice and get career ready.
              </p>
            </div>

            {/* Feature List */}
            <div className="space-y-3.5 lg:space-y-4 pt-1">

              {/* Feature 1 */}
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-blue-100/90 text-blue-600 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 leading-snug">Build Better Resumes</h2>
                  <p className="text-xs sm:text-[13px] text-slate-500 font-medium leading-relaxed">
                    Create, analyze and optimize your resume that gets you noticed.
                  </p>
                </div>
              </div>

              {/* Feature 2 */}
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-teal-100/90 text-teal-600 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 leading-snug">Mock Interviews</h2>
                  <p className="text-xs sm:text-[13px] text-slate-500 font-medium leading-relaxed">
                    Practice real interviews and get AI powered feedback.
                  </p>
                </div>
              </div>

              {/* Feature 3 */}
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-purple-100/90 text-purple-600 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 leading-snug">Curated Resources</h2>
                  <p className="text-xs sm:text-[13px] text-slate-500 font-medium leading-relaxed">
                    Access handpicked courses, articles and roadmap to learn smarter.
                  </p>
                </div>
              </div>

              {/* Feature 4 */}
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-amber-100/90 text-amber-600 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 leading-snug">Personalized Pathways</h2>
                  <p className="text-xs sm:text-[13px] text-slate-500 font-medium leading-relaxed">
                    Get a custom learning roadmap tailored to your career goals.
                  </p>
                </div>
              </div>

            </div>

            {/* Bottom Glass Callout Card */}
            <div className="bg-white/85 backdrop-blur-md border border-white/80 rounded-2xl p-3.5 shadow-sm flex items-center gap-3 max-w-[340px] mt-8 lg:mt-10">
              <div className="w-9 h-9 rounded-full bg-blue-100/90 text-blue-600 flex items-center justify-center shrink-0">
                <Rocket className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-xs sm:text-[13px] font-bold text-slate-900 leading-snug">Your future self is waiting.</p>
                <p className="text-[11px] text-slate-500 font-medium leading-relaxed mt-0.5">
                  Take the first step today and let <br />
                  <span className="text-blue-600 font-semibold">SprintHire</span> guide you to success.
                </p>
              </div>
            </div>

          </div>

          {/* Right Column: Floating Auth Card & Trust Badges */}
          <div className="lg:col-span-6 xl:col-span-6 flex flex-col items-center lg:items-end w-full">
            <div className="w-full max-w-[430px] xl:max-w-[450px]">

              {/* Main White Card */}
              <div className="bg-white border border-slate-200/80 rounded-3xl p-5 sm:p-6 lg:p-6.5 shadow-2xl shadow-slate-200/60 backdrop-blur-xs">

                {/* Mode Tabs (Sign In / Sign Up) */}
                <div className="flex bg-slate-100/90 p-1.5 rounded-2xl mb-3.5">
                  <button
                    type="button"
                    onClick={() => { setAuthMode("signin"); setError(null); setMessage(null); }}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${authMode === "signin"
                      ? "bg-white text-blue-600 shadow-sm border-b-2 border-blue-600"
                      : "text-slate-500 hover:text-slate-800"
                      }`}
                  >
                    <LogIn className="w-4 h-4" />
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => { setAuthMode("signup"); setError(null); setMessage(null); }}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${authMode === "signup"
                      ? "bg-white text-blue-600 shadow-sm border-b-2 border-blue-600"
                      : "text-slate-500 hover:text-slate-800"
                      }`}
                  >
                    <UserPlus className="w-4 h-4" />
                    Sign Up
                  </button>
                </div>

                {/* Role Selector: "I AM A" */}
                <div className="mb-3.5">
                  <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    I AM A
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setRole("student")}
                      className={`flex-1 flex items-center justify-center gap-2 py-2 px-2.5 text-xs sm:text-[13px] font-bold rounded-xl border transition-all cursor-pointer ${role === "student"
                        ? "border-blue-600 bg-blue-50/70 text-blue-700 font-extrabold shadow-2xs"
                        : "border-slate-200 text-slate-600 hover:border-slate-300 bg-white"
                        }`}
                    >
                      <GraduationCap className="w-4 h-4" />
                      <span className="truncate">Student / Candidate</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole("company")}
                      className={`flex-1 flex items-center justify-center gap-2 py-2 px-2.5 text-xs sm:text-[13px] font-bold rounded-xl border transition-all cursor-pointer ${role === "company"
                        ? "border-indigo-600 bg-indigo-50/70 text-indigo-700 font-extrabold shadow-2xs"
                        : "border-slate-200 text-slate-600 hover:border-slate-300 bg-white"
                        }`}
                    >
                      <Briefcase className="w-4 h-4" />
                      <span className="truncate">Company / Recruiter</span>
                    </button>
                  </div>
                </div>

                {/* Form Elements */}
                <form onSubmit={handleAuth} className="space-y-2.5 sm:space-y-3">

                  {authMode === "signin" ? (
                    /* SIGN IN FIELDS: USERNAME OR EMAIL & PASSWORD */
                    <div>
                      <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                        USERNAME OR EMAIL
                      </label>
                      <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                          <User className="h-4 w-4" />
                        </div>
                        <input
                          type="text"
                          value={signInIdentifier}
                          onChange={(e) => setSignInIdentifier(e.target.value)}
                          className="block w-full pl-10 pr-4 py-2 sm:py-2.5 border border-slate-200 rounded-xl bg-slate-50/60 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all text-xs sm:text-sm font-medium"
                          placeholder="Enter username or email"
                          required
                          autoComplete="username email"
                        />
                      </div>
                    </div>
                  ) : (
                    /* SIGN UP FIELDS: COMPACT 2-ROW DESIGN SO IT NEVER CLIPS */
                    <>
                      {/* Email Field */}
                      <div>
                        <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                          EMAIL ADDRESS <span className="text-red-500">*</span>
                        </label>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                            <Mail className="h-4 w-4" />
                          </div>
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="block w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl bg-slate-50/60 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all text-xs sm:text-sm font-medium"
                            placeholder="alex@example.com"
                            required
                            autoComplete="email"
                          />
                        </div>
                      </div>

                      {/* Side-by-Side Row: Username & Full Name */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {/* Username Handle Field */}
                        <div>
                          <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1 truncate">
                            USERNAME <span className="text-red-500">*</span>
                          </label>
                          <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                              <AtSign className="h-3.5 w-3.5" />
                            </div>
                            <input
                              type="text"
                              value={username}
                              onChange={(e) => setUsername(e.target.value)}
                              className="block w-full pl-8.5 pr-2.5 py-2 border border-slate-200 rounded-xl bg-slate-50/60 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all text-xs sm:text-sm font-medium"
                              placeholder="alexjohnson"
                              required
                              autoComplete="username"
                            />
                          </div>
                        </div>

                        {/* Full Name Field (Optional) */}
                        <div>
                          <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1 truncate">
                            FULL NAME <span className="text-slate-400 font-normal text-[9px]">(OPT.)</span>
                          </label>
                          <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                              <Sparkles className="h-3.5 w-3.5" />
                            </div>
                            <input
                              type="text"
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              className="block w-full pl-8.5 pr-2.5 py-2 border border-slate-200 rounded-xl bg-slate-50/60 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all text-xs sm:text-sm font-medium"
                              placeholder="Alex Johnson"
                              autoComplete="name"
                            />
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Password Field */}
                  <div>
                    <label className="block text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      PASSWORD <span className="text-red-500">*</span>
                    </label>
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-blue-600 transition-colors">
                        <Lock className="h-4 w-4" />
                      </div>
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="block w-full pl-10 pr-11 py-2 sm:py-2.5 border border-slate-200 rounded-xl bg-slate-50/60 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all text-xs sm:text-sm font-medium"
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

                  {/* Options row for Sign In: Remember me & Forgot Password */}
                  {authMode === "signin" && (
                    <div className="flex items-center justify-between text-xs pt-0.5">
                      <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-600 font-medium">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
                        />
                        <span>Remember me</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setError("Password reset is currently configured via administrator email.");
                        }}
                        className="text-blue-600 hover:text-blue-700 font-medium cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}

                  {/* Error Notification */}
                  {error && (
                    <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 animate-in fade-in">
                      <div className="w-1.5 h-1.5 rounded-full bg-red-600 mt-1 flex-shrink-0"></div>
                      <p className="text-xs text-red-700 font-semibold leading-relaxed">{error}</p>
                    </div>
                  )}

                  {/* Success / Info Banner */}
                  {message && !error && (
                    <div className="p-2.5 bg-blue-50/90 border border-blue-200 rounded-xl flex items-start gap-2.5 animate-in fade-in">
                      <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-blue-800 font-semibold leading-relaxed">{message}</p>
                    </div>
                  )}

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className={`w-full flex justify-center items-center space-x-2 py-2.5 sm:py-3 px-4 rounded-xl text-xs sm:text-sm font-bold text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed group shadow-md hover:shadow-lg mt-2 sm:mt-2.5 cursor-pointer ${role === "company"
                      ? "bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 focus:ring-indigo-600"
                      : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 focus:ring-blue-600"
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

              {/* Trust Badges Below Card */}
              <div className="mt-3 text-center space-y-1.5 shrink-0">
                <p className="text-[11px] text-slate-500 font-medium">
                  Secure, reliable and built for your success.
                </p>
                <div className="flex items-center justify-center gap-4 text-[11px] text-slate-600 font-medium">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                    <span>Your data is safe</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-blue-600" />
                    <span>Trusted by students</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Rocket className="w-3.5 h-3.5 text-blue-600" />
                    <span>Built for your growth</span>
                  </div>
                </div>
              </div>

            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="text-center py-2 text-[11px] text-slate-900 border-t border-slate-200/40 shrink-0">
          SprintHire &copy; 2026.
        </div>

      </div>
    </div>
  );
}
