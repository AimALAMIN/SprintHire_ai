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

    const isActive = (path: string) => {
        if (path === "/") return pathname === "/";
        return pathname.startsWith(path);
    };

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
                                href="/student/profile"
                                className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors ${isActive("/student/profile")
                                    ? "bg-blue-50 text-blue-700"
                                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                                    }`}
                            >
                                <UserCircle className="w-5 h-5" />
                                Profile
                            </Link>
                            <Link
                                href="/student/resume/builder"
                                className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors ${isActive("/student/resume")
                                    ? "bg-blue-50 text-blue-700"
                                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                                    }`}
                            >
                                <LayoutDashboard className="w-5 h-5" />
                                Resume Portal
                            </Link>
                            <Link
                                href="/student/interview"
                                className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors ${isActive("/student/interview")
                                    ? "bg-blue-50 text-blue-700"
                                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                                    }`}
                            >
                                <Mic className="w-5 h-5" />
                                Interview Portal
                            </Link>
                            <Link
                                href="/student/jobs"
                                className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors ${isActive("/student/jobs")
                                    ? "bg-blue-50 text-blue-700"
                                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                                    }`}
                            >
                                <Briefcase className="w-5 h-5" />
                                Jobs
                            </Link>
                            <Link
                                href="/internships"
                                className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors ${isActive("/internships")
                                    ? "bg-blue-50 text-blue-700"
                                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                                    }`}
                            >
                                <GraduationCap className="w-5 h-5" />
                                Internships
                            </Link>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        {userEmail ? (
                            <>
                                <button
                                    onClick={handleSignOut}
                                    className="px-5 py-2.5 text-sm font-bold text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                                >
                                    Sign Out
                                </button>
                                <Link
                                    href="/student/profile"
                                    className="px-6 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-all shadow-sm hover:shadow-md active:scale-95"
                                >
                                    My Dashboard
                                </Link>
                            </>
                        ) : (
                            <>
                                <Link
                                    href="/login"
                                    className="px-5 py-2.5 text-sm font-bold text-slate-700 hover:text-blue-600 transition-colors"
                                >
                                    Log In
                                </Link>
                                <Link
                                    href="/login"
                                    className="px-6 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-all shadow-sm hover:shadow-md active:scale-95"
                                >
                                    Sign Up
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </nav>
    );
}
