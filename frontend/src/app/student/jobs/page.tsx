"use client";

import { useState, useEffect } from "react";
import SidebarLayout from "@/components/SidebarLayout";
import { supabase } from "@/lib/supabase";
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
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();

    useEffect(() => {
        const fetchRecommendedJobs = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                router.push("/login");
                return;
            }

            try {
                // 1. Get user's skills
                const skillsRes = await fetch("http://localhost:8000/api/jobs/extract-skills/", {
                    method: "POST",
                    headers: {
                        "Authorization": `Bearer ${session.access_token}`,
                        "Content-Type": "application/json"
                    }
                });

                if (!skillsRes.ok) {
                    const errData = await skillsRes.json().catch(() => ({}));
                    if (errData.error && errData.error.includes("No resume found")) {
                        setError("You need to upload and analyze your resume in the Resume Portal first before we can recommend jobs!");
                    } else {
                         setError("Failed to extract skills. Please try again later.");
                    }
                    setLoading(false);
                    return;
                }

                const skillsData = await skillsRes.json();
                const userSkills = skillsData.skills || [];

                if (userSkills.length === 0) {
                     setError("No skills found on your resume. Please update your resume and try again.");
                     setLoading(false);
                     return;
                }

                // 2. Fetch matched jobs
                const matchRes = await fetch("http://localhost:8000/api/jobs/match/", {
                    method: "POST",
                    headers: {
                        "Authorization": `Bearer ${session.access_token}`,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ skills: userSkills })
                });

                if (matchRes.ok) {
                    const matchedData = await matchRes.json();
                    setJobs(matchedData);
                } else {
                    setError("Failed to match jobs.");
                }

            } catch (err: any) {
                console.error("Error fetching jobs:", err);
                setError("An error occurred while connecting to the server.");
            } finally {
                setLoading(false);
            }
        };

        fetchRecommendedJobs();
    }, [router]);

    return (
        <SidebarLayout>
            <div className="p-4 sm:p-8 max-w-6xl mx-auto w-full min-h-[80vh] flex flex-col">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-6 mb-8 gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md">
                            <Briefcase className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Recommended Jobs</h1>
                            <p className="text-slate-500 text-sm font-medium mt-1">AI-matched opportunities based on your extracted resume skills.</p>
                        </div>
                    </div>
                </div>

                {error ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-white border border-slate-200 rounded-3xl shadow-sm">
                        <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center mb-4">
                            <ServerCrash className="w-8 h-8 text-red-600" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-800 mb-2">Could Not Fetch Matches</h3>
                        <p className="text-slate-500 max-w-md mx-auto mb-6">{error}</p>
                        {error.includes("Resume Portal") && (
                            <Link 
                                href="/student/resume/builder"
                                className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center gap-2 transition-all shadow-md"
                            >
                                Go to Resume Portal <ArrowRight className="w-4 h-4" />
                            </Link>
                        )}
                    </div>
                ) : loading ? (
                    <div className="flex-1 flex flex-col items-center justify-center min-h-[40vh]">
                         <div className="w-12 h-12 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin mb-4"></div>
                         <p className="text-slate-500 font-medium">Analyzing your skills and finding matches...</p>
                    </div>
                ) : jobs.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-white border border-slate-200 rounded-3xl shadow-sm">
                        <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mb-4">
                            <Search className="w-8 h-8 text-slate-400" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-800 mb-2">No Matches Found</h3>
                        <p className="text-slate-500 max-w-md mx-auto">We couldn't find any active job listings that strongly match your current resume skills. Check back soon or update your resume!</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {jobs.map((job) => (
                            <div key={job.id} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col">
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1">{job.title}</h3>
                                        <div className="flex items-center gap-3 text-sm font-medium text-slate-500 mt-1">
                                            <span className="flex items-center gap-1"><Building2 className="w-4 h-4" /> {job.company_name}</span>
                                        </div>
                                    </div>
                                    {job.match_percentage !== undefined && (
                                        <div className="flex flex-col items-end">
                                             <div className="inline-flex items-center justify-center px-3 py-1 bg-green-50 text-green-700 font-bold text-sm rounded-lg border border-green-200 shadow-sm">
                                                {job.match_percentage}% Match
                                             </div>
                                        </div>
                                    )}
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
                                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Key Required Skills</h4>
                                    <div className="flex flex-wrap gap-2 mb-6">
                                        {job.required_skills.slice(0, 5).map((skill, idx) => (
                                            <span key={idx} className="px-2.5 py-1 bg-slate-50 border border-slate-200 text-slate-600 text-xs font-semibold rounded-lg">
                                                {skill}
                                            </span>
                                        ))}
                                        {job.required_skills.length > 5 && (
                                             <span className="px-2.5 py-1 bg-slate-50 border border-slate-200 text-slate-500 text-xs font-semibold rounded-lg">
                                                 +{job.required_skills.length - 5} more
                                             </span>
                                        )}
                                    </div>
                                    <Link 
                                        href={`/student/interview/${job.id}`}
                                        className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-sm group"
                                    >
                                        Apply & Start AI Interview
                                        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </SidebarLayout>
    );
}
