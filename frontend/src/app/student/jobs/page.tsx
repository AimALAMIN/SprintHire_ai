"use client";

import { useState, useEffect } from "react";
import SidebarLayout from "@/components/SidebarLayout";
import { supabase } from "@/lib/supabase";
import { apiUrl } from "@/lib/api";
import { Briefcase, Building2, MapPin, Search, AlertCircle, ArrowRight, ServerCrash } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Job {
  id: number;
  title: string;
  company_name: string;
  description: string;
  required_skills: string[];
  location: string;
  match_percentage?: number;
}

export default function JobsPortal() {
    const [jobs, setJobs] = useState<Job[]>([]);
    const [loading, setLoading] = useState(true);
    const router = useRouter();

    useEffect(() => {
        const fetchJobs = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                router.push("/login");
                return;
            }

            try {
                const res = await fetch(apiUrl("/api/jobs/public/"));
                if (res.ok) {
                    const data = await res.json();
                    setJobs(data);
                }

            } catch (err) {
                console.error("Error fetching jobs:", err);
            } finally {
                setLoading(false);
            }
        };

        fetchJobs();
    }, [router]);

    return (
        <SidebarLayout>
            <div className="p-4 sm:p-8 max-w-6xl mx-auto w-full min-h-screen">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-6 mb-8 gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md">
                            <Briefcase className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Available Opportunities</h1>
                            <p className="text-slate-500 text-sm font-medium mt-1">Browse and apply for active roles posted by our partner recruiters.</p>
                        </div>
                    </div>
                </div>

                {loading ? (
                    <div className="flex flex-col items-center justify-center min-h-[40vh]">
                         <div className="w-12 h-12 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin mb-4"></div>
                         <p className="text-slate-500 font-medium">Fetching job listings...</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {jobs.length === 0 ? (
                            <div className="col-span-full text-center p-12 bg-white border border-slate-200 rounded-3xl">
                                <Search className="w-10 h-10 text-slate-300 mx-auto mb-4" />
                                <h3 className="text-lg font-bold text-slate-800 mb-2">No Jobs Posted Yet</h3>
                                <p className="text-slate-500">Recruiters are currently preparing new roles. Check back soon!</p>
                            </div>
                        ) : (
                            jobs.map((job) => (
                                <div key={job.id} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col">
                                    <div className="flex justify-between items-start mb-4">
                                        <div>
                                            <h3 className="text-lg font-bold text-slate-900 line-clamp-1">{job.title}</h3>
                                            <div className="flex items-center gap-3 text-sm font-medium text-slate-500 mt-1">
                                                <span className="flex items-center gap-1"><Building2 className="w-4 h-4" /> {job.company_name}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 text-xs font-semibold text-slate-500 mb-4">
                                         <span className="flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-md">
                                            <MapPin className="w-3.5 h-3.5" /> 
                                            {job.location || 'Remote'}
                                         </span>
                                    </div>
                                    <p className="text-sm text-slate-600 mb-6 line-clamp-3 leading-relaxed flex-1">
                                        {job.description}
                                    </p>
                                    <div className="mt-auto">
                                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Requirements</h4>
                                        <div className="flex flex-wrap gap-2 mb-6">
                                            {job.required_skills.slice(0, 5).map((skill, idx) => (
                                                <span key={idx} className="px-2.5 py-1 bg-slate-50 border border-slate-200 text-slate-600 text-xs font-semibold rounded-lg">
                                                    {skill}
                                                </span>
                                            ))}
                                        </div>
                                        <Link 
                                            href={`/student/interview/${job.id}`}
                                            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-sm group"
                                        >
                                            Apply Now
                                            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                                        </Link>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>
        </SidebarLayout>
    );
}
