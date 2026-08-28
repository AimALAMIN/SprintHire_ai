"use client";

import { useState, useEffect } from "react";
import CompanySidebarLayout from "@/components/CompanySidebarLayout";
import { Building2, Globe, FileText, Save, ServerCrash } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { apiUrl } from "@/lib/api";

export default function CompanyInfoPage() {
    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(true);
    const [status, setStatus] = useState<{ type: 'success' | 'error', msg: string } | null>(null);
    const [formData, setFormData] = useState({
        name: "",
        website: "",
        description: "",
    });

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const { data: { session } } = await supabase.auth.getSession();
                if (!session) return;

                const res = await fetch(apiUrl("/api/jobs/company/profile/"), {
                    headers: { "Authorization": `Bearer ${session.access_token}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    setFormData({
                        name: data.name || "",
                        website: data.website || "",
                        description: data.description || ""
                    });
                }
            } catch (err) {
                console.error(err);
            } finally {
                setFetching(false);
            }
        };
        fetchProfile();
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setStatus(null);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) return;

            const res = await fetch(apiUrl("/api/jobs/company/profile/"), {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${session.access_token}`
                },
                body: JSON.stringify(formData)
            });


            if (res.ok) {
                setStatus({ type: 'success', msg: 'Profile updated successfully!' });
            } else {
                const data = await res.json();
                setStatus({ type: 'error', msg: data.detail || 'Failed to update profile' });
            }
        } catch (err) {
            console.error(err);
            setStatus({ type: 'error', msg: 'A network error occurred. Please try again.' });
        } finally {
            setLoading(false);
        }
    };

    if (fetching) return (
        <CompanySidebarLayout>
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="w-10 h-10 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin"></div>
            </div>
        </CompanySidebarLayout>
    );

    return (
        <CompanySidebarLayout>
            <div className="p-4 sm:p-8 max-w-4xl mx-auto w-full">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-6 mb-8 gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md">
                            <Building2 className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Recruiter Profile</h1>
                            <p className="text-slate-500 text-sm font-medium mt-1">Manage your professional information and company details.</p>
                        </div>
                    </div>
                </div>

                {status && (
                    <div className={`p-4 rounded-xl mb-8 flex items-center gap-3 font-medium text-sm animate-in fade-in slide-in-from-top-2 ${status.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'
                        }`}>
                        <div className={`w-2 h-2 rounded-full ${status.type === 'success' ? 'bg-green-500' : 'bg-red-500'}`}></div>
                        {status.msg}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-8">
                    <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden p-8 space-y-6">

                        <div>
                            <label className="block text-sm font-bold text-slate-700 mb-2">Recruiter / Company Name</label>
                            <input
                                type="text"
                                name="name"
                                required
                                value={formData.name}
                                onChange={handleChange}
                                className="block w-full px-4 py-3 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all sm:text-sm font-medium outline-none"
                                placeholder="Your Name or Company"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-bold text-slate-700 mb-2">Official Website</label>
                            <div className="relative group">
                                <Globe className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                                <input
                                    type="url"
                                    name="website"
                                    value={formData.website}
                                    onChange={handleChange}
                                    className="block w-full pl-11 pr-4 py-3 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all sm:text-sm font-medium outline-none"
                                    placeholder="https://example.com"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-bold text-slate-700 mb-2">Profile / Company Description</label>
                            <textarea
                                name="description"
                                value={formData.description}
                                onChange={handleChange}
                                rows={6}
                                className="block w-full px-4 py-3 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all sm:text-sm font-medium outline-none resize-y"
                                placeholder="Describe your background or organization..."
                            />
                        </div>
                    </div>

                    <div className="flex justify-end pt-4">
                        <button
                            type="submit"
                            disabled={loading}
                            className="px-10 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-lg hover:shadow-indigo-200 disabled:bg-slate-300 disabled:shadow-none"
                        >
                            {loading ? (
                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                            ) : (
                                <Save className="w-5 h-5" />
                            )}
                            {loading ? "SAVING..." : "SAVE PROFILE"}
                        </button>
                    </div>
                </form>
            </div>
        </CompanySidebarLayout>
    );
}

