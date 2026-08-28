"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { apiUrl } from "@/lib/api";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Mail, KeyRound, ArrowRight, Briefcase, GraduationCap } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [role, setRole] = useState<"student" | "company">("student");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const router = useRouter();

  // Disabling auto-login redirect on mount as requested.
  // The user should stay on the login page until they explicitly submit.
  useEffect(() => {
    // supabase.auth.getSession().then(({ data: { session } }) => {
    //   if (session) {
    //     syncProfileAndRedirect(session.access_token, role);
    //   }
    // });
  }, []);

  const syncProfileAndRedirect = async (token: string, selectedRole: string) => {
    try {
      const res = await fetch(apiUrl("/api/auth/profile/"), {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        let profile = await res.json();
        
        // Always try to UPDATE their role based on what they just selected, 
        // to ensure it matches their intent on this login attempt.
        const updateRes = await fetch(apiUrl("/api/auth/profile/"), {
          method: "PUT",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ role: selectedRole })
        });

        
        if (updateRes.ok) {
           profile = await updateRes.json();
        }

        if (profile.role === "company") {
          router.push("/company/info");
        } else {
          router.push("/student/profile");
        }
      } else {
         router.push("/student/profile");
      }
    } catch (e) {
      console.error(e);
      router.push("/student/profile");
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    if (!isOtpSent) {
      // Step 1: Send OTP via Supabase
      const { error } = await supabase.auth.signInWithOtp({ 
        email,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined,
        }
      });

      if (error) {
        setError(error.message);
      } else {
        setIsOtpSent(true);
        setMessage("A 6-digit login code has been sent to your email!");
      }
      setLoading(false);
    } else {
      // Step 2: Verify OTP via Supabase
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token: otp,
        type: 'email'
      });

      if (error) {
        setError(error.message);
        setLoading(false);
      } else if (data?.session) {
        await syncProfileAndRedirect(data.session.access_token, role);
      } else {
        setError("Invalid code or session expired.");
        setLoading(false);
      }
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
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center p-6 bg-white rounded-2xl mb-6 shadow-sm border border-slate-100">
            <Image 
              src="/main-logo.png" 
              alt="SprintHire" 
              width={400} 
              height={100} 
              className="h-24 w-auto object-contain"
              priority
            />
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 mb-3 tracking-tight">
            Welcome to SprintHire
          </h1>
          <p className="text-sm text-slate-600 font-medium">
             {isOtpSent ? "Enter the 6-digit code sent to your email" : "Sign in or create an account with your email"}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-lg">
          
          {/* Role Toggle */}
          <div className="flex bg-slate-100 p-1.5 rounded-xl mb-8">
            <button
              onClick={() => setRole("student")}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-bold rounded-lg transition-all ${
                role === "student" 
                  ? "bg-white text-blue-600 shadow-sm" 
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              Student
            </button>
            <button
               onClick={() => setRole("company")}
               className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-bold rounded-lg transition-all ${
                 role === "company" 
                   ? "bg-white text-blue-600 shadow-sm" 
                   : "text-slate-500 hover:text-slate-700"
               }`}
            >
              <Briefcase className="w-4 h-4" />
              Company
            </button>
          </div>

          <form onSubmit={handleAuth} className="space-y-5">
            {!isOtpSent ? (
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Email Address
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none transition-colors group-focus-within:text-blue-600 text-slate-400">
                    <Mail className="h-5 w-5" />
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="block w-full pl-11 pr-4 py-3 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all sm:text-sm font-medium"
                    placeholder="name@company.com"
                    required
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  6-Digit Verification Code
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none transition-colors group-focus-within:text-blue-600 text-slate-400">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <input
                    type="text"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="block w-full pl-11 pr-4 py-3 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all sm:text-sm font-medium tracking-[0.5em] text-center"
                    placeholder="000000"
                    required
                    maxLength={6}
                  />
                </div>
                <button 
                  type="button"
                  onClick={() => setIsOtpSent(false)}
                  className="mt-2 text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors"
                >
                  Change Email
                </button>
              </div>
            )}


            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3">
                <div className="w-1.5 h-1.5 rounded-full bg-red-600"></div>
                <p className="text-sm text-red-700 font-medium">{error}</p>
              </div>
            )}
            
            {message && !error && (
              <div className="p-3 bg-green-50 border border-green-200 rounded-xl flex items-center gap-3">
                <div className="w-1.5 h-1.5 rounded-full bg-green-600"></div>
                <p className="text-sm text-green-700 font-medium">{message}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center items-center space-x-2 py-3 px-4 border border-transparent rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed group shadow-sm hover:shadow mt-2"
            >
              <span>{loading ? "Processing..." : !isOtpSent ? "Get Login Code" : "Verify & Login"}</span>
              {!loading && (
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              )}
            </button>
          </form>


          <div className="mt-8">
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

            <div className="mt-6 flex gap-4">
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="w-full flex justify-center items-center space-x-2 py-2.5 px-4 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-200 transition-all shadow-sm"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="currentColor" d="M21.35,11.1H12.18V13.83H18.69C18.36,17.64 15.19,19.27 12.19,19.27C8.36,19.27 5,16.25 5,12C5,7.9 8.2,4.73 12.2,4.73C15.29,4.73 17.1,6.7 17.1,6.7L19,4.72C19,4.72 16.56,2 12.1,2C6.42,2 2.03,6.8 2.03,12C2.03,17.05 6.16,22 12.25,22C17.6,22 21.5,18.33 21.5,12.91C21.5,11.76 21.35,11.1 21.35,11.1V11.1Z" />
                </svg>
                <span>Google</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
