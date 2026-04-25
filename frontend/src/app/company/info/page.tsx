"use client";

import { useState, useEffect } from "react";
import CompanySidebarLayout from "@/components/CompanySidebarLayout";
import { Building2, Globe, FileText, Save, ServerCrash } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function CompanyInfoPage() {
    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(true);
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
                
                const res = await fetch("http://127.0.0.1:8000/api/company/profile/", {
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
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) return;

            const res = await fetch("http://127.0.0.1:8000/api/company/profile/", {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${session.access_token}`
                },
                body: JSON.stringify(formData)
            });

            if (res.ok) alert("Company information updated!");
        } catch (err) {
            console.error(err);
            alert("Failed to update profile");
        } finally {
            setLoading(false);
        }
    };

    if (fetching) return <CompanySidebarLayout><div className="p-8">Loading...</div></CompanySidebarLayout>;

    return (
        <CompanySidebarLayout>
            <div className="p-4 sm:p-8 max-w-5xl mx-auto w-full">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-6 mb-8 gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md">
                            <Building2 className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Company Information</h1>
                            <p className="text-slate-500 text-sm font-medium mt-1">Manage your organization's public profile.</p>
                        </div>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-8">
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden p-6 grid grid-cols-1 gap-6">
                        
                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Company Name</label>
                            <input
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                className="block w-full px-4 py-3 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 focus:ring-2 focus:ring-indigo-600 focus:bg-white transition-all sm:text-sm font-medium"
                                placeholder="Acme Corp"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Website</label>
                            <input
                                type="url"
                                name="website"
                                value={formData.website}
                                onChange={handleChange}
                                className="block w-full px-4 py-3 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 focus:ring-2 focus:ring-indigo-600 focus:bg-white transition-all sm:text-sm font-medium"
                                placeholder="https://acme.com"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Company Description</label>
                            <textarea
                                name="description"
                                value={formData.description}
                                onChange={handleChange}
                                rows={5}
                                className="block w-full px-4 py-3 border border-slate-300 rounded-xl bg-slate-50 text-slate-900 focus:ring-2 focus:ring-indigo-600 focus:bg-white transition-all sm:text-sm font-medium"
                                placeholder="We are building the future of..."
                            />
                        </div>
                    </div>

                    <div className="flex justify-end pt-4 gap-4">
                        <button
                            type="submit"
                            disabled={loading}
                            className="px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-md disabled:bg-slate-300 disabled:shadow-none"
                        >
                            {loading ? "SAVING..." : <><Save className="w-5 h-5"/> SAVE PROFILE</>}
                        </button>
                    </div>
                </form>
            </div>
        </CompanySidebarLayout>
    );
}
