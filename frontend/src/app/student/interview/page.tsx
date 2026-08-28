"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { apiUrl } from "@/lib/api";
import { useRouter } from "next/navigation";
import SidebarLayout from "@/components/SidebarLayout";
import { Mic, Calendar, Clock, ArrowRight, PlayCircle, Plus } from "lucide-react";
import Link from "next/link";

export default function InterviewDashboard() {
    const router = useRouter();
    const [interviews, setInterviews] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [currentTime, setCurrentTime] = useState(new Date());

    useEffect(() => {
        // Update time every minute
        const timer = setInterval(() => setCurrentTime(new Date()), 60000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const fetchInterviews = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                router.push("/login");
                return;
            }

            try {
                const res = await fetch(apiUrl("/api/jobs/scheduled/"), {
                    headers: { "Authorization": `Bearer ${session.access_token}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    setInterviews(data);
                }

            } catch (err) {
                console.error("Error fetching scheduled interviews", err);
            } finally {
                setLoading(false);
            }
        };
        fetchInterviews();
    }, [router]);

    const isInterviewActive = (scheduledTimeString: string) => {
        const scheduledTime = new Date(scheduledTimeString);
        // Allow starting 5 minutes before scheduled time
        const startTime = new Date(scheduledTime.getTime() - 5 * 60000);
        return currentTime >= startTime;
    };

    if (loading) {
        return <SidebarLayout><div className="p-8 text-center text-slate-500">Loading your interviews...</div></SidebarLayout>;
    }

    return (
        <SidebarLayout>
            <div className="p-4 sm:p-8 max-w-6xl mx-auto">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 border-b border-slate-200 pb-6">
                    <div>
                        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Adaptive Interviews</h1>
                        <p className="text-slate-500 mt-1 font-medium">Manage and access your upcoming AI interview sessions.</p>
                    </div>
                    <Link href="/student/resume/analyzer" className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-sm transition-colors text-sm">
                        <Plus className="w-4 h-4" />
                        New Practice Interview
                    </Link>
                </div>

                {interviews.length === 0 ? (
                    <div className="text-center py-20 bg-slate-50 border border-slate-200 border-dashed rounded-3xl">
                        <div className="w-20 h-20 bg-slate-200 rounded-full flex items-center justify-center mx-auto mb-4">
                            <Calendar className="w-8 h-8 text-slate-400" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-900">No upcoming interviews</h3>
                        <p className="text-slate-500 mt-2 max-w-sm mx-auto text-sm">
                            You don't have any interviews scheduled yet. Head over to the Resume Analyzer to create a practice session.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {interviews.map((interview) => {
                            const dateObj = new Date(interview.scheduled_time);
                            const active = isInterviewActive(interview.scheduled_time);
                            const isCompleted = interview.status === 'completed';

                            return (
                                <div key={interview.id} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col h-full relative overflow-hidden group">
                                    <div className="absolute top-0 right-0 w-32 h-32 bg-slate-50 rounded-full -mr-10 -mt-10 opacity-50"></div>
                                    
                                    <div className="flex items-start justify-between mb-4 relative z-10">
                                        <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
                                            <Mic className="w-6 h-6" />
                                        </div>
                                        {isCompleted ? (
                                            <span className="px-3 py-1 bg-slate-100 text-slate-600 text-xs font-bold rounded-full border border-slate-200">Completed</span>
                                        ) : active ? (
                                            <span className="px-3 py-1 bg-emerald-100 text-emerald-700 text-xs font-bold rounded-full border border-emerald-200 flex items-center gap-1">
                                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                                Ready
                                            </span>
                                        ) : (
                                            <span className="px-3 py-1 bg-amber-100 text-amber-700 text-xs font-bold rounded-full border border-amber-200">Upcoming</span>
                                        )}
                                    </div>

                                    <h3 className="text-lg font-bold text-slate-900 mb-1 relative z-10 line-clamp-1" title={interview.job_title || "Practice Interview"}>
                                        {interview.job_title || "Practice Interview"}
                                    </h3>
                                    <p className="text-sm text-slate-500 font-medium mb-6 relative z-10 line-clamp-1" title={interview.company_name || "SprintHire AI"}>
                                        {interview.company_name || "SprintHire AI"}
                                    </p>

                                    <div className="mt-auto space-y-3 relative z-10">
                                        <div className="flex items-center gap-2 text-sm text-slate-600 font-medium">
                                            <Calendar className="w-4 h-4 text-slate-400" />
                                            {dateObj.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                                        </div>
                                        <div className="flex items-center gap-2 text-sm text-slate-600 font-medium">
                                            <Clock className="w-4 h-4 text-slate-400" />
                                            {dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </div>

                                        {isCompleted ? (
                                            <button disabled className="w-full mt-4 py-3 bg-slate-100 text-slate-400 rounded-xl font-bold text-sm tracking-wide flex items-center justify-center gap-2">
                                                Completed
                                            </button>
                                        ) : active ? (
                                            <Link href={`/student/interview/${interview.id}?type=scheduled`} className="w-full mt-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm tracking-wide flex items-center justify-center gap-2 shadow-md transition-all">
                                                Start Interview
                                                <PlayCircle className="w-4 h-4" />
                                            </Link>
                                        ) : (
                                            <button disabled className="w-full mt-4 py-3 bg-slate-100 text-slate-500 rounded-xl font-bold text-sm tracking-wide flex items-center justify-center gap-2 border border-slate-200">
                                                Starts at {dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </SidebarLayout>
    );
}
