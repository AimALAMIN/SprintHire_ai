"use client";

import { useState, useEffect } from "react";
import SidebarLayout from "@/components/SidebarLayout";
import { User, Phone, Mail, Link as LinkIcon, Github, Linkedin, Calendar, BadgeInfo, Save, AlertCircle, FileText, Plus } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function ProfilePage() {
    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [formData, setFormData] = useState({
        full_name: "",
        age: "",
        gender: "",
        phone_number: "",
        linkedin_url: "",
        github_url: "",
        portfolio_url: "",
        bio: "",
        profile_photo: null as any,
    });
    const [resumes, setResumes] = useState<any[]>([]);
    const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

    const showToast = (message: string, type: "success" | "error" = "success") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    useEffect(() => {
        const fetchProfile = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) return;

            try {
                const response = await fetch("http://127.0.0.1:8000/api/auth/profile/", {
                    method: "GET",
                    headers: {
                        "Authorization": `Bearer ${session.access_token}`
                    }
                });
                if (response.ok) {
                    const data = await response.json();
                    setFormData({
                        full_name: data.full_name || "",
                        age: data.age !== null ? String(data.age) : "",
                        gender: data.gender || "",
                        phone_number: data.phone_number || "",
                        linkedin_url: data.linkedin_url || "",
                        github_url: data.github_url || "",
                        portfolio_url: data.portfolio_url || "",
                        bio: data.bio || "",
                        profile_photo: data.profile_photo || null,
                    });
                }
            } catch (err) {
                console.error("Error fetching profile:", err);
            } finally {
                setFetching(false);
            }
        };

        const fetchResumes = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) return;

            try {
                const response = await fetch("http://127.0.0.1:8000/api/resume/save-to-profile/", {
                    headers: { "Authorization": `Bearer ${session.access_token}` }
                });
                if (response.ok) {
                    const data = await response.json();
                    setResumes(data);
                }
            } catch (err) {
                console.error("Error fetching resumes:", err);
            }
        };

        fetchProfile();
        fetchResumes();
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
            setError("Session expired. Please log in again.");
            setLoading(false);
            return;
        }

        try {
            const fd = new FormData();
            Object.entries(formData).forEach(([key, value]) => {
                if (key === 'profile_photo') {
                    if (value instanceof File) fd.append(key, value);
                } else if (value !== null && value !== undefined) {
                    fd.append(key, String(value));
                }
            });

            const response = await fetch("http://127.0.0.1:8000/api/auth/profile/", {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${session.access_token}`
                },
                body: fd,
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.detail || errData.error || "Failed to save profile");
            }

            showToast("Profile info saved successfully!");
        } catch (err: any) {
            console.error(err);
            setError(err.message || "An error occurred while saving.");
        } finally {
            setLoading(false);
        }
    };

    const [uploading, setUploading] = useState(false);

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
            setError("Session expired. Please log in again.");
            setUploading(false);
            return;
        }

        const formData = new FormData();
        formData.append("resume", file);

        try {
            const response = await fetch("http://127.0.0.1:8000/api/resume/save-to-profile/", {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${session.access_token}`
                },
                body: formData,
            });

            if (!response.ok) throw new Error("Upload failed");
            
            // Refresh list
            const res = await fetch("http://127.0.0.1:8000/api/resume/save-to-profile/", {
                headers: { "Authorization": `Bearer ${session.access_token}` }
            });
            if (res.ok) setResumes(await res.json());
            
            showToast("Resume uploaded successfully!");
        } catch (err: any) {
            console.error(err);
            setError(err.message || "Failed to upload resume.");
        } finally {
            setUploading(false);
            // Clear input
            e.target.value = "";
        }
    };

    if (fetching) {
        return (
            <SidebarLayout>
                <div className="flex items-center justify-center min-h-[60vh]">
                    <div className="w-10 h-10 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin"></div>
                </div>
            </SidebarLayout>
        );
    }

    return (
        <SidebarLayout>
            <div className="p-4 sm:p-8 max-w-5xl mx-auto w-full">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-6 mb-8 gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center shadow-md">
                            <User className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">My Personal Info</h1>
                            <p className="text-slate-500 text-sm font-medium mt-1">Manage your details for standardizing your job search and interviews.</p>
                        </div>
                    </div>
                </div>

                {error && (
                    <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
                        <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
                        <p className="text-sm text-red-800 font-semibold">{error}</p>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-8">
                    {/* Section 1: Basic Details */}
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
                            <BadgeInfo className="w-5 h-5 text-blue-600" />
                            <h2 className="text-lg font-bold text-slate-800">Basic Information</h2>
                        </div>
                        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">

                            {/* Full Name */}
                            <div className="col-span-1 md:col-span-2">
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Full Name</label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                        <User className="h-5 w-5" />
                                    </div>
                                    <input
                                        type="text"
                                        name="full_name"
                                        value={formData.full_name}
                                        onChange={handleChange}
                                        className="block w-full pl-11 pr-4 py-3 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all sm:text-sm font-medium"
                                        placeholder="John Doe"
                                    />
                                </div>
                            </div>

                            {/* Age */}
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Age</label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                        <Calendar className="h-5 w-5" />
                                    </div>
                                    <input
                                        type="number"
                                        name="age"
                                        value={formData.age}
                                        onChange={handleChange}
                                        className="block w-full pl-11 pr-4 py-3 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all sm:text-sm font-medium"
                                        placeholder="25"
                                    />
                                </div>
                            </div>

                            {/* Gender */}
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Gender</label>
                                <select
                                    name="gender"
                                    value={formData.gender}
                                    onChange={handleChange}
                                    className="block w-full px-4 py-3 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all sm:text-sm font-medium appearance-none"
                                >
                                    <option value="" disabled>Select Gender</option>
                                    <option value="male">Male</option>
                                    <option value="female">Female</option>
                                    <option value="nonbinary">Non-binary</option>
                                    <option value="prefer_not_to_say">Prefer not to say</option>
                                </select>
                            </div>

                            {/* Phone */}
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Phone Number</label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                        <Phone className="h-5 w-5" />
                                    </div>
                                    <input
                                        type="tel"
                                        name="phone_number"
                                        value={formData.phone_number}
                                        onChange={handleChange}
                                        className="block w-full pl-11 pr-4 py-3 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all sm:text-sm font-medium"
                                        placeholder="+1 (555) 000-0000"
                                    />
                                </div>
                            </div>

                        </div>
                    </div>

                    {/* Section: Profile Photo */}
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden mb-8">
                        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
                            <User className="w-5 h-5 text-blue-600" />
                            <h2 className="text-lg font-bold text-slate-800">Identity Verification Photo</h2>
                        </div>
                        <div className="p-6 flex flex-col md:flex-row items-center gap-8">
                            <div className="w-32 h-32 rounded-2xl bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden shrink-0 relative group">
                                {formData.profile_photo ? (
                                    <img 
                                        src={typeof formData.profile_photo === 'string' ? (formData.profile_photo.startsWith('http') ? formData.profile_photo : `http://127.0.0.1:8000${formData.profile_photo}`) : URL.createObjectURL(formData.profile_photo)} 
                                        alt="Profile" 
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <User className="w-12 h-12 text-slate-300" />
                                )}
                                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <p className="text-[10px] text-white font-black uppercase tracking-widest">Update</p>
                                </div>
                                <input 
                                    type="file" 
                                    accept="image/*" 
                                    className="absolute inset-0 opacity-0 cursor-pointer" 
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) setFormData({ ...formData, profile_photo: file });
                                    }}
                                />
                            </div>
                            <div className="flex-1">
                                <h3 className="text-sm font-black text-slate-900 uppercase tracking-tight mb-2">Requirement for AI Interviews</h3>
                                <p className="text-xs text-slate-500 leading-relaxed max-w-sm">
                                    Please upload a clear, front-facing profile photo. Our AI will use this to verify your identity during live interview sessions. <span className="text-blue-600 font-bold">Interviews cannot start without a verified photo.</span>
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Section 2: Online Presence */}
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
                            <LinkIcon className="w-5 h-5 text-blue-600" />
                            <h2 className="text-lg font-bold text-slate-800">Professional Links</h2>
                        </div>
                        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">

                            {/* LinkedIn */}
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">LinkedIn URL</label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                        <Linkedin className="h-5 w-5" />
                                    </div>
                                    <input
                                        type="url"
                                        name="linkedin_url"
                                        value={formData.linkedin_url}
                                        onChange={handleChange}
                                        className="block w-full pl-11 pr-4 py-3 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all sm:text-sm font-medium"
                                        placeholder="https://linkedin.com/in/username"
                                    />
                                </div>
                            </div>

                            {/* GitHub */}
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">GitHub Profile</label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                        <Github className="h-5 w-5" />
                                    </div>
                                    <input
                                        type="url"
                                        name="github_url"
                                        value={formData.github_url}
                                        onChange={handleChange}
                                        className="block w-full pl-11 pr-4 py-3 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all sm:text-sm font-medium"
                                        placeholder="https://github.com/username"
                                    />
                                </div>
                            </div>

                            {/* Portfolio */}
                            <div className="col-span-1 md:col-span-2">
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Personal Website / Portfolio</label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                        <LinkIcon className="h-5 w-5" />
                                    </div>
                                    <input
                                        type="url"
                                        name="portfolio_url"
                                        value={formData.portfolio_url}
                                        onChange={handleChange}
                                        className="block w-full pl-11 pr-4 py-3 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all sm:text-sm font-medium"
                                        placeholder="https://myportfolio.com"
                                    />
                                </div>
                            </div>

                        </div>
                    </div>

                    {/* Section 3: Your Resumes */}
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <FileText className="w-5 h-5 text-blue-600" />
                                <h2 className="text-lg font-bold text-slate-800">Your Resumes</h2>
                            </div>
                            <div>
                                <input
                                    type="file"
                                    id="resume-upload"
                                    className="hidden"
                                    accept=".pdf"
                                    onChange={handleUpload}
                                    disabled={uploading}
                                />
                                <label
                                    htmlFor="resume-upload"
                                    className={`px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg cursor-pointer transition-all shadow-sm flex items-center gap-2 ${uploading ? 'opacity-50 cursor-not-allowed' : ''}`}
                                >
                                    {uploading ? (
                                        <div className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
                                    ) : (
                                        <Plus className="w-3 h-3" />
                                    )}
                                    UPLOAD NEW
                                </label>
                            </div>
                        </div>
                        <div className="p-6">
                            {resumes.length === 0 ? (
                                <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                                    <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                                    <p className="text-slate-500 font-medium">No resumes uploaded yet.</p>
                                    <p className="text-xs text-slate-400 mt-1">Files you save in the Analyzer or Builder will appear here.</p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {resumes.map((resume) => (
                                        <div key={resume.id} className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-xl hover:border-blue-300 transition-colors group">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-all">
                                                    <FileText className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <p className="text-sm font-bold text-slate-800">{resume.name}</p>
                                                    <p className="text-xs text-slate-500">{new Date(resume.created_at).toLocaleDateString()} • {resume.content_json ? 'Resume Builder' : 'PDF Upload'}</p>
                                                </div>
                                            </div>
                                            <button 
                                                type="button"
                                                onClick={async () => {
                                                    const { data: { session } } = await supabase.auth.getSession();
                                                    if (!session) return alert("Session expired");
                                                    window.open(`http://127.0.0.1:8000/api/resume/view/${resume.id}/?token=${session.access_token}`, '_blank');
                                                }}
                                                className="text-xs font-bold text-blue-600 hover:text-blue-700 underline"
                                            >
                                                VIEW
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex justify-end pt-4 gap-4">
                        <button
                            type="submit"
                            disabled={loading}
                            className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-md disabled:bg-slate-300 disabled:shadow-none"
                        >
                            {loading ? (
                                <>
                                    <div className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
                                    SAVING...
                                </>
                            ) : (
                                <>
                                    <Save className="w-5 h-5" />
                                    SAVE PROFILE
                                </>
                            )}
                        </button>
                    </div>
                </form>

                {/* Toast Notification */}
                {toast && (
                    <div className={`fixed bottom-8 right-8 px-6 py-4 rounded-xl shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4 duration-300 z-50 ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                        {toast.type === 'success' ? <Save className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                        <p className="font-bold text-sm tracking-wide">{toast.message}</p>
                    </div>
                )}
            </div>
        </SidebarLayout>
    );
}
