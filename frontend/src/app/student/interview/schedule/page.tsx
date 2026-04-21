"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import SidebarLayout from "@/components/SidebarLayout";
import { UserCircle, FileText, Calendar, CheckCircle2, AlertCircle, Camera, Clock } from "lucide-react";
import Image from "next/image";

export default function ScheduleInterviewPage() {
    const router = useRouter();
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Form state
    const [profileData, setProfileData] = useState<any>(null);
    const [savedResumes, setSavedResumes] = useState<any[]>([]);
    const [selectedResumeId, setSelectedResumeId] = useState<string | null>(null);
    const [scheduledTime, setScheduledTime] = useState<string>("");
    const [customJd, setCustomJd] = useState<string>("");

    useEffect(() => {
        const loadData = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                router.push("/login");
                return;
            }

            // Load stored JD and resume from Analyzer if exists
            if (typeof window !== 'undefined') {
                const jd = sessionStorage.getItem('analyzer_jd');
                if (jd) setCustomJd(jd);
                
                const resId = sessionStorage.getItem('analyzer_resume_id');
                if (resId) setSelectedResumeId(resId);
            }

            try {
                // Fetch profile
                const profileRes = await fetch("http://127.0.0.1:8000/api/auth/profile/", {
                    headers: { "Authorization": `Bearer ${session.access_token}` }
                });
                if (profileRes.ok) {
                    setProfileData(await profileRes.json());
                }

                // Fetch resumes
                const resumeRes = await fetch("http://127.0.0.1:8000/api/resume/save-to-profile/", {
                    headers: { "Authorization": `Bearer ${session.access_token}` }
                });
                if (resumeRes.ok) {
                    setSavedResumes(await resumeRes.json());
                }

            } catch (err) {
                console.error("Error loading data", err);
                setError("Failed to load your profile data.");
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [router]);

    const handleProfileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files || !e.target.files[0]) return;
        
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;

        const formData = new FormData();
        formData.append("profile_photo", e.target.files[0]);

        try {
            const res = await fetch("http://127.0.0.1:8000/api/auth/profile/", {
                method: "PUT",
                headers: { "Authorization": `Bearer ${session.access_token}` },
                body: formData
            });
            if (res.ok) {
                const updated = await res.json();
                setProfileData(updated);
            } else {
                setError("Failed to upload profile photo.");
            }
        } catch (err) {
            setError("Error uploading photo.");
        }
    };

    const handleSchedule = async () => {
        if (!scheduledTime) {
            setError("Please select a date and time.");
            return;
        }

        setSubmitting(true);
        setError(null);

        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;

        try {
            const payload = {
                custom_jd: customJd,
                resume: selectedResumeId || null,
                scheduled_time: new Date(scheduledTime).toISOString(),
            };

            const res = await fetch("http://127.0.0.1:8000/api/jobs/scheduled/", {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${session.access_token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                // Clear session storage
                sessionStorage.removeItem('analyzer_jd');
                sessionStorage.removeItem('analyzer_resume_id');
                router.push('/student/interview');
            } else {
                let errorMessage = "Failed to schedule interview.";
                try {
                    const data = await res.json();
                    errorMessage = data.error || errorMessage;
                } catch (e) {
                    // If parsing fails, it's likely an HTML error page (500 or 404)
                    errorMessage = `Server Error (${res.status}): Please check if the backend is running correctly.`;
                }
                setError(errorMessage);
            }
        } catch (err) {
            console.error("Error scheduling", err);
            setError("An error occurred while scheduling. Check your connection.");
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) return <SidebarLayout><div className="p-8 text-center text-slate-500">Loading your profile...</div></SidebarLayout>;

    return (
        <SidebarLayout>
            <div className="p-4 sm:p-8 max-w-4xl mx-auto">
                <div className="mb-8">
                    <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Schedule Your Adaptive Interview</h1>
                    <p className="text-slate-500 mt-2 font-medium">Complete your setup to initiate the AI recruitment session.</p>
                </div>

                {error && (
                    <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3">
                        <AlertCircle className="w-5 h-5 text-red-600" />
                        <p className="text-sm text-red-800 font-semibold">{error}</p>
                    </div>
                )}

                <div className="space-y-6">
                    {/* STEP 1: Profile Image */}
                    <div className={`bg-white border rounded-2xl p-6 transition-all ${step === 1 ? 'border-blue-500 shadow-md ring-4 ring-blue-50' : 'border-slate-200 opacity-70'}`}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold flex items-center gap-2">
                                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs text-white ${step === 1 ? 'bg-blue-600' : 'bg-slate-300'}`}>1</span>
                                Verify Identity
                            </h2>
                            {step > 1 && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                        </div>
                        
                        {step === 1 && (
                            <div className="flex flex-col items-center sm:flex-row sm:items-start gap-6 mt-4">
                                <div className="relative group">
                                    <div className="w-32 h-32 rounded-2xl overflow-hidden border-2 border-slate-200 bg-slate-50 flex items-center justify-center">
                                        {profileData?.profile_photo ? (
                                            <Image 
                                                src={profileData.profile_photo.startsWith('http') ? profileData.profile_photo : `http://127.0.0.1:8000${profileData.profile_photo}`} 
                                                alt="Profile" 
                                                width={128} height={128} className="w-full h-full object-cover" 
                                                unoptimized
                                            />
                                        ) : (
                                            <UserCircle className="w-16 h-16 text-slate-300" />
                                        )}
                                    </div>
                                    <label className="absolute bottom-[-10px] right-[-10px] bg-white p-2 rounded-full shadow-lg border border-slate-200 cursor-pointer hover:bg-blue-50 hover:text-blue-600 transition-colors">
                                        <Camera className="w-5 h-5" />
                                        <input type="file" accept="image/*" className="hidden" onChange={handleProfileUpload} />
                                    </label>
                                </div>
                                <div className="flex-1 text-center sm:text-left">
                                    <p className="text-sm text-slate-600 mb-4 font-medium">Your profile photo is required for proctoring verification during the interview.</p>
                                    <button onClick={() => setStep(2)} className="px-6 py-2 bg-slate-900 text-white rounded-lg font-bold text-sm hover:bg-slate-800 transition-colors">Confirm Identity</button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* STEP 2: Resume */}
                    <div className={`bg-white border rounded-2xl p-6 transition-all ${step === 2 ? 'border-blue-500 shadow-md ring-4 ring-blue-50' : 'border-slate-200 opacity-70'}`}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold flex items-center gap-2">
                                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs text-white ${step === 2 ? 'bg-blue-600' : 'bg-slate-300'}`}>2</span>
                                Select Resume Context
                            </h2>
                            {step > 2 && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                        </div>
                        
                        {step === 2 && (
                            <div className="mt-4">
                                <p className="text-sm text-slate-600 mb-4 font-medium">The AI will use this resume to personalize your interview questions.</p>
                                <div className="space-y-3 max-h-60 overflow-y-auto mb-4">
                                    {savedResumes.map(resume => (
                                        <label key={resume.id} className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-all ${selectedResumeId === String(resume.id) ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:border-slate-300 bg-slate-50'}`}>
                                            <input type="radio" name="resume" value={resume.id} checked={selectedResumeId === String(resume.id)} onChange={() => setSelectedResumeId(String(resume.id))} className="w-4 h-4 text-blue-600 border-slate-300 focus:ring-blue-500" />
                                            <FileText className={`w-5 h-5 ${selectedResumeId === String(resume.id) ? 'text-blue-600' : 'text-slate-400'}`} />
                                            <span className="text-sm font-bold text-slate-700 flex-1">{resume.name}</span>
                                        </label>
                                    ))}
                                    {savedResumes.length === 0 && (
                                        <p className="text-sm text-slate-500 italic">No saved resumes found. You can proceed without one, but it's recommended.</p>
                                    )}
                                </div>
                                <div className="flex gap-3">
                                    <button onClick={() => setStep(1)} className="px-6 py-2 bg-slate-100 text-slate-700 rounded-lg font-bold text-sm hover:bg-slate-200 transition-colors">Back</button>
                                    <button onClick={() => setStep(3)} className="px-6 py-2 bg-slate-900 text-white rounded-lg font-bold text-sm hover:bg-slate-800 transition-colors">Confirm Resume</button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* STEP 3: Schedule */}
                    <div className={`bg-white border rounded-2xl p-6 transition-all ${step === 3 ? 'border-blue-500 shadow-md ring-4 ring-blue-50' : 'border-slate-200 opacity-70'}`}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold flex items-center gap-2">
                                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs text-white ${step === 3 ? 'bg-blue-600' : 'bg-slate-300'}`}>3</span>
                                Schedule Interview
                            </h2>
                        </div>
                        
                        {step === 3 && (
                            <div className="mt-4">
                                <p className="text-sm text-slate-600 mb-6 font-medium">Select a date and time. We will send you an email reminder 30 minutes prior to the session.</p>
                                
                                <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 mb-6">
                                    <Clock className="w-6 h-6 text-slate-400" />
                                    <input 
                                        type="datetime-local" 
                                        value={scheduledTime}
                                        onChange={(e) => setScheduledTime(e.target.value)}
                                        className="bg-transparent border-none focus:ring-0 text-slate-900 font-bold w-full"
                                    />
                                </div>

                                <div className="flex gap-3 pt-4 border-t border-slate-100">
                                    <button onClick={() => setStep(2)} disabled={submitting} className="px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-bold text-sm hover:bg-slate-200 transition-colors">Back</button>
                                    <button 
                                        onClick={handleSchedule} 
                                        disabled={submitting || !scheduledTime}
                                        className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                                    >
                                        {submitting ? "Scheduling..." : "Complete Setup & Schedule"}
                                        {!submitting && <Calendar className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </SidebarLayout>
    );
}
