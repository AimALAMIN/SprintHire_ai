"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
    LayoutDashboard,
    Mic,
    Briefcase,
    GraduationCap,
    LogOut,
    UserCircle,
    Menu,
    X,
    ChevronDown,
    User
} from "lucide-react";

export default function SidebarLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();
    const [userEmail, setUserEmail] = useState<string | null>(null);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

    useEffect(() => {
        const checkUser = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                router.push("/login"); // Force unauthenticated users back to login
            } else {
                setUserEmail(session.user.email || "User");
            }
        };
        checkUser();
    }, [router]);

    const handleSignOut = async () => {
        await supabase.auth.signOut();
        router.push("/login");
    };

    const isActive = (path: string) => pathname === path;

    const NavLinks = () => (
        <>
            <Link
                href="/profile"
                className={`px-4 py-3 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors ${isActive("/profile")
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
            >
                <User className="w-5 h-5" />
                My Personal Info
            </Link>
            <Link
                href="/dashboard"
                className={`px-4 py-3 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors ${isActive("/dashboard")
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
            >
                <LayoutDashboard className="w-5 h-5" />
                Resume Portal
            </Link>
            <Link
                href="/interview"
                className={`px-4 py-3 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors ${isActive("/interview")
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
            >
                <Mic className="w-5 h-5" />
                Interview Portal
            </Link>
            <Link
                href="/jobs"
                className={`px-4 py-3 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors ${isActive("/jobs")
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
            >
                <Briefcase className="w-5 h-5" />
                Jobs
            </Link>
            <Link
                href="/internships"
                className={`px-4 py-3 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors ${isActive("/internships")
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
            >
                <GraduationCap className="w-5 h-5" />
                Internships
            </Link>
        </>
    );

    return (
        <div className="min-h-screen bg-slate-50 flex font-sans">
            {/* Desktop Sidebar */}
            <aside className="hidden md:flex flex-col w-72 bg-white border-r border-slate-200 fixed h-full z-40">
                <div className="p-6 border-b border-slate-200">
                    <Link href="/" className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center shadow-sm shrink-0">
                            <span className="text-white font-extrabold text-2xl leading-none">S</span>
                        </div>
                        <span className="font-extrabold text-3xl tracking-tight text-slate-900">SprintHire</span>
                    </Link>
                </div>
                <div className="flex-1 overflow-y-auto py-6 px-4 space-y-2">
                    <NavLinks />
                </div>
            </aside>

            {/* Mobile Menu Overlay */}
            {mobileMenuOpen && (
                <div className="md:hidden fixed inset-0 z-50 flex">
                    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)}></div>
                    <aside className="relative w-72 max-w-[80%] bg-white h-full flex flex-col shadow-2xl">
                        <div className="p-6 border-b border-slate-200 flex items-center justify-between">
                            <Link href="/" className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-sm">
                                    <span className="text-white font-extrabold text-xl leading-none">S</span>
                                </div>
                                <span className="font-extrabold text-2xl tracking-tight text-slate-900">SprintHire</span>
                            </Link>
                            <button onClick={() => setMobileMenuOpen(false)} className="p-2 text-slate-500">
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto py-4 px-4 space-y-2">
                            <NavLinks />
                        </div>
                    </aside>
                </div>
            )}

            {/* Main Content Area */}
            <div className="flex-1 md:ml-72 flex flex-col min-h-screen relative">
                {/* Header section with Profile */}
                <header className="sticky top-0 z-30 bg-slate-50/80 backdrop-blur-md border-b border-slate-200 h-20 flex items-center justify-between px-4 sm:px-8">
                    <div className="flex items-center gap-4">
                        <button onClick={() => setMobileMenuOpen(true)} className="md:hidden p-2 text-slate-600 hover:bg-slate-200 rounded-lg transition-colors">
                            <Menu className="w-6 h-6" />
                        </button>
                    </div>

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

                        {/* Profile Dropdown */}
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
                </header>

                {/* Page Content */}
                <main className="flex-1">
                    {children}
                </main>
            </div>
        </div>
    );
}
