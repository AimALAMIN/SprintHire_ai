"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Mic, Briefcase, GraduationCap, UserCircle, ChevronDown, LogOut } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function Navbar() {
    const pathname = usePathname();
    const router = useRouter();
    const [userEmail, setUserEmail] = useState<string | null>(null);
    const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

    useEffect(() => {
        const checkUser = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (session) {
                setUserEmail(session.user.email || "User");
            }
        };
        checkUser();
    }, []);

    const handleSignOut = async () => {
        await supabase.auth.signOut();
        setUserEmail(null);
        router.push("/login");
    };

    const isActive = (path: string) => pathname === path;

    return (
        <nav className="sticky top-0 z-50 w-full bg-white/80 backdrop-blur-md border-b border-slate-200 shadow-sm">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    <div className="flex items-center gap-8">
                        <Link href="/" className="flex items-center">
                            <Image
                                src="/main-logo.png"
                                alt="SprintHire"
                                width={380}
                                height={120}
                                className="h-auto w-auto max-h-20 object-contain"
                                priority
                            />
                        </Link>

                        <div className="hidden md:flex items-center space-x-1">
                            <Link
                                href="/resume/builder"
                                className={`px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors ${isActive("/resume/builder")
                                    ? "bg-blue-50 text-blue-700"
                                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                                    }`}
                            >
                                <LayoutDashboard className="w-4 h-4" />
                                Resume Portal
                            </Link>
                            <Link
                                href="/interview"
                                className={`px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors ${isActive("/interview")
                                    ? "bg-blue-50 text-blue-700"
                                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                                    }`}
                            >
                                <Mic className="w-4 h-4" />
                                Interview Portal
                            </Link>
                            <Link
                                href="/jobs"
                                className={`px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors ${isActive("/jobs")
                                    ? "bg-blue-50 text-blue-700"
                                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                                    }`}
                            >
                                <Briefcase className="w-4 h-4" />
                                Jobs
                            </Link>
                            <Link
                                href="/internships"
                                className={`px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors ${isActive("/internships")
                                    ? "bg-blue-50 text-blue-700"
                                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                                    }`}
                            >
                                <GraduationCap className="w-4 h-4" />
                                Internships
                            </Link>
                        </div>
                    </div>

                    {userEmail ? (
                        <div className="flex items-center gap-4 relative">
                            <button
                                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                                className="flex items-center gap-3 px-3 py-2 bg-white border border-slate-200 rounded-xl shadow-sm hover:shadow-md transition-all focus:outline-none focus:ring-2 focus:ring-blue-500"
                            >
                                <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center border border-slate-200">
                                    <UserCircle className="w-5 h-5 text-slate-500" />
                                </div>
                                <div className="hidden sm:block text-left">
                                    <p className="text-sm font-semibold text-slate-700 leading-tight">My Profile</p>
                                </div>
                                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${profileDropdownOpen ? 'rotate-180' : ''}`} />
                            </button>

                            {profileDropdownOpen && (
                                <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2 origin-top-right">
                                    <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Signed in as</p>
                                        <p className="text-sm font-semibold text-slate-900 truncate" title={userEmail || ""}>{userEmail}</p>
                                    </div>
                                    <div className="p-2">
                                        <button
                                            onClick={handleSignOut}
                                            className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 rounded-xl transition-colors text-left"
                                        >
                                            <LogOut className="w-4 h-4" />
                                            Sign Out
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="flex items-center gap-4">
                            {/* Empty as requested for unauthenticated state */}
                        </div>
                    )}
                </div>
            </div>
        </nav>
    );
}
