"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { apiUrl } from "@/lib/api";
import { Upload, FileText, Briefcase, Zap, CheckCircle2, ChevronRight, AlertCircle, Save, BookOpen, Youtube, GraduationCap, PlayCircle, RotateCcw } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import SidebarLayout from "@/components/SidebarLayout";

export default function ResumeAnalyzerPage() {
    const [file, setFile] = useState<File | null>(null);
    const [jd, setJd] = useState("");
    const [analyzing, setAnalyzing] = useState(false);
    const [result, setResult] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const router = useRouter();
    const [savedResumes, setSavedResumes] = useState<any[]>([]);
    const [selectedResumeId, setSelectedResumeId] = useState<string | null>(null);
    const [useSaved, setUseSaved] = useState(false);
    const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
    const [courses, setCourses] = useState<any[]>([]);
    const [loadingCourses, setLoadingCourses] = useState(false);

    // Persistence Logic
    useEffect(() => {
        const savedJd = sessionStorage.getItem("analyzer_jd");
        const savedResult = sessionStorage.getItem("analyzer_result");
        const savedResumeId = sessionStorage.getItem("analyzer_resume_id");
        const savedUseSaved = sessionStorage.getItem("analyzer_use_saved");

        if (savedJd) setJd(savedJd);
        if (savedResult) setResult(JSON.parse(savedResult));
        if (savedResumeId) setSelectedResumeId(savedResumeId);
        if (savedUseSaved === "true") setUseSaved(true);
    }, []);

    useEffect(() => {
        if (jd) sessionStorage.setItem("analyzer_jd", jd);
        else sessionStorage.removeItem("analyzer_jd");

        if (result) sessionStorage.setItem("analyzer_result", JSON.stringify(result));
        else sessionStorage.removeItem("analyzer_result");

        if (selectedResumeId) sessionStorage.setItem("analyzer_resume_id", selectedResumeId);
        else sessionStorage.removeItem("analyzer_resume_id");

        sessionStorage.setItem("analyzer_use_saved", String(useSaved));
    }, [jd, result, selectedResumeId, useSaved]);

    const handleReset = () => {
        setFile(null);
        setJd("");
        setResult(null);
        setError(null);
        setSelectedResumeId(null);
        setUseSaved(false);
        setCourses([]);
        sessionStorage.removeItem("analyzer_jd");
        sessionStorage.removeItem("analyzer_result");
        sessionStorage.removeItem("analyzer_resume_id");
        sessionStorage.removeItem("analyzer_use_saved");
    };

    const showToast = (message: string, type: "success" | "error" = "success") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    const handleFileSelect = (selectedFile: File) => {
        if (selectedFile.type !== "application/pdf") {
            setError("Please upload a valid PDF file.");
            return;
        }
        if (selectedFile.size > 5 * 1024 * 1024) {
            setError("File size exceeds 5MB limit.");
            return;
        }
        setFile(selectedFile);
        setError(null);
        if (useSaved) {
            setUseSaved(false);
            setSelectedResumeId(null);
        }
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            setFile(e.dataTransfer.files[0]);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
            setSelectedResumeId(null);
        }
    };

    useEffect(() => {
        const fetchResumes = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) return;
            try {
                const response = await fetch(apiUrl("/api/resume/save-to-profile/"), {
                    headers: { "Authorization": `Bearer ${session.access_token}` }
                });
                if (response.ok) setSavedResumes(await response.json());
            } catch (err) {
                console.error("Error fetching resumes:", err);
            }
        };
        fetchResumes();
    }, []);

    const handleAnalyze = async () => {
        if ((!file && !selectedResumeId) || !jd) {
            setError("Please provide both a resume and a job description.");
            return;
        }
        setError(null);
        setAnalyzing(true);
        setResult(null);
        setCourses([]);

        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;

        if (!token) {
            setError("Authentication error. Please sign in again.");
            setAnalyzing(false);
            return;
        }

        try {
            const formData = new FormData();
            if (selectedResumeId) {
                formData.append("resume_id", selectedResumeId);
            } else if (file) {
                formData.append("resume", file);
            }
            formData.append("jd", jd);

            const response = await fetch(apiUrl("/api/resume/upload/"), {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${token}`
                },
                body: formData,
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.detail || errData.error || `Server returned ${response.status}`);
            }

            const data = await response.json();
            setResult(data);
        } catch (err: any) {
            console.error(err);
            setError(err.message || "An error occurred during analysis.");
        } finally {
            setAnalyzing(false);
        }
    };

    const handleSaveToProfile = async () => {
        if (!result) return;
        setAnalyzing(true);
        setError(null);

        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
            setError("Session expired. Please log in again.");
            setAnalyzing(false);
            return;
        }

        const formData = new FormData();
        formData.append("name", file?.name || "Analyzed Resume");
        formData.append("resume_text", result.resume_text);
        if (file) {
            formData.append("resume", file);
        }

        try {
            const response = await fetch(apiUrl("/api/resume/save-to-profile/"), {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${session.access_token}`
                },
                body: formData,
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.error || "Failed to save to profile");
            }

            showToast("Resume saved to profile successfully!");
        } catch (err: any) {
            console.error(err);
            setError(err.message || "Failed to save to profile.");
        } finally {
            setAnalyzing(false);
        }
    };

    const handleAddCourseToLearning = async (course: any) => {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;

        try {
            const response = await fetch(apiUrl("/api/jobs/learning/roadmap/add-course/"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${session.access_token}`
                },
                body: JSON.stringify({ 
                    course: {
                        title: course.title,
                        platform: course.platform,
                        url: course.url,
                        description: course.description,
                        skills: [course.skill || "General"]
                    }
                }),
            });

            if (response.ok) {
                showToast("Course added to your Learning Roadmap!", "success");
            } else {
                const errData = await response.json().catch(() => ({}));
                showToast(errData.error || "Failed to add course.", "error");
            }
        } catch (err) {
            console.error(err);
            showToast("An error occurred.", "error");
        }
    };

    const handleGetCourses = async () => {
        if (!result) return;
        setLoadingCourses(true);
        setError(null);

        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
            setError("Session expired. Please log in again.");
            setLoadingCourses(false);
            return;
        }

        try {
            const response = await fetch(apiUrl("/api/jobs/courses/recommend/"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${session.access_token}`
                },
                body: JSON.stringify({ 
                    skills: result.missing_skills || [],
                    strong_skills: result.strong_skills || []
                }),
            });


            if (!response.ok) {
                throw new Error("Failed to fetch course recommendations");
            }

            const data = await response.json();
            setCourses(data.courses || []);
        } catch (err: any) {
            console.error(err);
            setError(err.message || "Failed to load course recommendations.");
        } finally {
            setLoadingCourses(false);
        }
    };

    return (
        <SidebarLayout>
            <div className="p-4 sm:p-8">
                <div className="max-w-6xl mx-auto space-y-8">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-6 gap-4">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center shadow-md">
                                <Zap className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Resume Analyzer</h1>
                                <p className="text-slate-500 text-sm font-medium mt-1">Upload your resume & job description to get AI-powered gap analysis</p>
                            </div>
                        </div>

                        <button 
                            onClick={handleReset}
                            className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl transition-colors text-sm"
                        >
                            <RotateCcw className="w-4 h-4" />
                            Reset Analysis
                        </button>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {/* Input Section */}
                        <div className="space-y-6">
                            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                                <div className="flex items-center gap-2 mb-2">
                                    <FileText className="w-5 h-5 text-blue-600" />
                                    <h2 className="text-lg font-bold tracking-tight text-slate-900">1. Upload Resume</h2>
                                </div>
                                <p className="text-sm text-slate-500 mb-6 font-medium">Choose an existing resume or upload a new one.</p>

                                <div className="flex bg-slate-100 p-1 rounded-xl mb-6">
                                    <button
                                        onClick={() => setUseSaved(false)}
                                        className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${!useSaved ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                    >
                                        UPLOAD NEW
                                    </button>
                                    <button
                                        onClick={() => setUseSaved(true)}
                                        className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${useSaved ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                    >
                                        SAVED RESUMES ({savedResumes.length})
                                    </button>
                                </div>

                                {!useSaved ? (
                                    <label
                                        className={`flex flex-col items-center justify-center w-full h-40 border-2 ${isDragging ? "border-blue-500 bg-blue-50" : "border-slate-200 bg-slate-50"} border-dashed rounded-xl cursor-pointer hover:bg-slate-100 transition-colors group relative`}
                                        onDragOver={handleDragOver}
                                        onDragLeave={handleDragLeave}
                                        onDrop={handleDrop}
                                    >
                                        <div className="flex flex-col items-center justify-center pt-5 pb-6 pointer-events-none">
                                            <Upload className={`w-8 h-8 ${isDragging ? "text-blue-600" : "text-slate-400"} group-hover:text-blue-600 transition-colors mb-3`} />
                                            <p className="mb-2 text-sm text-slate-600 font-medium">
                                                <span className="text-blue-600 font-bold">Click to upload</span> or drag and drop
                                            </p>
                                            <p className="text-xs text-slate-400 font-bold tracking-wider">PDF ONLY (MAX. 5MB)</p>
                                        </div>
                                        <input type="file" className="hidden" accept=".pdf" onChange={handleFileChange} />
                                    </label>
                                ) : (
                                    <div className="space-y-3 max-h-40 overflow-y-auto pr-1">
                                        {savedResumes.length === 0 ? (
                                            <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                                                <p className="text-slate-400 text-xs font-medium">No saved resumes found.</p>
                                            </div>
                                        ) : (
                                            savedResumes.map((resume) => (
                                                <button
                                                    key={resume.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedResumeId(resume.id);
                                                        setFile(null);
                                                    }}
                                                    className={`w-full flex items-center gap-3 p-3 rounded-xl border transition-all text-left ${selectedResumeId === resume.id ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-slate-50 hover:border-slate-300'}`}
                                                >
                                                    <FileText className={`w-4 h-4 ${selectedResumeId === resume.id ? 'text-blue-600' : 'text-slate-400'}`} />
                                                    <span className={`text-xs font-bold truncate ${selectedResumeId === resume.id ? 'text-blue-900' : 'text-slate-700'}`}>{resume.name}</span>
                                                    {selectedResumeId === resume.id && <CheckCircle2 className="w-4 h-4 text-blue-600 ml-auto shrink-0" />}
                                                </button>
                                            ))
                                        )}
                                    </div>
                                )}
                                {file && (
                                    <div className="mt-4 p-3 bg-blue-50 border border-blue-100 rounded-xl flex items-center gap-3">
                                        <CheckCircle2 className="w-5 h-5 text-blue-600" />
                                        <span className="text-sm text-blue-900 font-semibold truncate">{file.name}</span>
                                    </div>
                                )}
                            </div>

                            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                                <div className="flex items-center gap-2 mb-2">
                                    <Briefcase className="w-5 h-5 text-blue-600" />
                                    <h2 className="text-lg font-bold tracking-tight text-slate-900">2. Job Description</h2>
                                </div>
                                <p className="text-sm text-slate-500 mb-6 font-medium">Paste the job requirements to evaluate against.</p>

                                <textarea
                                    value={jd}
                                    onChange={(e) => setJd(e.target.value)}
                                    rows={8}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all resize-none font-medium"
                                    placeholder="Paste the job description here..."
                                ></textarea>
                            </div>

                            {error && (
                                <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
                                    <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
                                    <p className="text-sm text-red-800 font-semibold">{error}</p>
                                </div>
                            )}

                            <button
                                onClick={handleAnalyze}
                                disabled={analyzing || (!file && !selectedResumeId) || !jd}
                                className="w-full py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-md disabled:shadow-none tracking-wide"
                            >
                                {analyzing ? (
                                    <>
                                        <div className="w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
                                        ANALYZING FIT...
                                    </>
                                ) : (
                                    <>
                                        GENERATE GAP ANALYSIS
                                        <ChevronRight className="w-5 h-5" />
                                    </>
                                )}
                            </button>
                        </div>

                        {/* Output Section */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col h-full">
                            <h2 className="text-lg font-bold tracking-tight text-slate-900 mb-6">Analysis Results</h2>

                            {analyzing ? (
                                <div className="flex-1 flex flex-col items-center justify-center space-y-6 text-slate-500">
                                    <div className="relative">
                                        <div className="w-20 h-20 border-4 border-slate-100 rounded-full"></div>
                                        <div className="absolute top-0 left-0 w-20 h-20 border-4 border-blue-600 rounded-full border-t-transparent animate-spin"></div>
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <Zap className="w-8 h-8 text-blue-600 animate-pulse" />
                                        </div>
                                    </div>
                                    <div className="text-center">
                                        <p className="font-bold text-slate-800">Extracting entity mapping...</p>
                                        <p className="text-sm mt-1 font-medium">Comparing skills using our AI engine</p>
                                    </div>
                                </div>
                            ) : result ? (
                                <div className="space-y-6 flex-1">
                                    {/* Score Card */}
                                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 flex items-center justify-between">
                                        <div>
                                            <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">Overall Match</p>
                                            <p className="text-slate-600 text-sm font-medium">Based on skill semantic similarity</p>
                                        </div>
                                        <div className="flex items-baseline gap-1">
                                            <span className="text-5xl font-black text-blue-600">
                                                {result.overall_match_score}
                                            </span>
                                            <span className="text-xl font-bold text-slate-400">%</span>
                                        </div>
                                    </div>

                                    {/* Capabilities */}
                                    <div className="space-y-6">
                                        <div>
                                            <h3 className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-3 flex items-center gap-2">
                                                <div className="w-2 h-2 rounded-full bg-emerald-500"></div> Strong Matches
                                            </h3>
                                            <div className="flex flex-wrap gap-2">
                                                {result.strong_skills.map((skill: string, i: number) => (
                                                    <span key={i} className="px-3 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-semibold rounded-lg shadow-sm">
                                                        {skill}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>

                                        {result.partial_match && result.partial_match.length > 0 && (
                                            <div>
                                                <h3 className="text-xs font-bold text-amber-600 uppercase tracking-wider mb-3 flex items-center gap-2">
                                                    <div className="w-2 h-2 rounded-full bg-amber-500"></div> Partial Matches
                                                </h3>
                                                <div className="flex flex-wrap gap-2">
                                                    {result.partial_match.map((skill: string, i: number) => (
                                                        <span key={i} className="px-3 py-1.5 bg-amber-50 border border-amber-200 text-amber-700 text-sm font-semibold rounded-lg shadow-sm">
                                                            {skill}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        <div>
                                            <h3 className="text-xs font-bold text-red-600 uppercase tracking-wider mb-3 flex items-center gap-2">
                                                <div className="w-2 h-2 rounded-full bg-red-500"></div> Critical Gaps
                                            </h3>
                                            <div className="flex flex-wrap gap-2">
                                                {result.missing_skills.map((skill: string, i: number) => (
                                                    <span key={i} className="px-3 py-1.5 bg-red-50 border border-red-200 text-red-700 text-sm font-semibold rounded-lg shadow-sm">
                                                        {skill}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="border-t border-slate-200 pt-6 mt-6 space-y-4">
                                        {result.missing_skills && result.missing_skills.length > 0 && courses.length === 0 && (
                                            <button
                                                onClick={handleGetCourses}
                                                disabled={loadingCourses}
                                                className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white rounded-xl font-bold transition-all text-sm tracking-wide shadow-md flex items-center justify-center gap-2"
                                            >
                                                {loadingCourses ? (
                                                    <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
                                                ) : <BookOpen className="w-4 h-4" />}
                                                {loadingCourses ? "FINDING BEST COURSES..." : "GET COURSE RECOMMENDATIONS"}
                                            </button>
                                        )}

                                        {courses.length > 0 && (
                                            <div className="mt-6 space-y-4">
                                                <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                                                    <GraduationCap className="w-5 h-5 text-indigo-600" />
                                                    Recommended Learning Paths
                                                </h3>
                                                <div className="grid grid-cols-1 gap-3 max-h-80 overflow-y-auto pr-2 pb-2">
                                                    {courses.map((course, idx) => {
                                                        const isUdemy = course.platform.toLowerCase() === 'udemy';
                                                        const isCoursera = course.platform.toLowerCase() === 'coursera';
                                                        const isYouTube = course.platform.toLowerCase() === 'youtube';
                                                        return (
                                                             <div key={idx} className="flex flex-col p-4 border border-slate-200 rounded-xl hover:border-indigo-300 hover:shadow-md transition-all bg-white group gap-2 relative">
                                                                  <div className="flex items-center gap-2">
                                                                      {isUdemy && <span className="px-2 py-1 bg-purple-100 text-purple-700 text-[10px] font-black rounded uppercase">Udemy</span>}
                                                                      {isCoursera && <span className="px-2 py-1 bg-blue-100 text-blue-700 text-[10px] font-black rounded uppercase">Coursera</span>}
                                                                      {isYouTube && <Youtube className="w-5 h-5 text-red-600" />}
                                                                      <span className="text-xs font-semibold text-slate-500 truncate ml-auto">Target: {course.skill}</span>
                                                                  </div>
                                                                  <p className="font-bold text-slate-800 text-sm group-hover:text-indigo-600 transition-colors line-clamp-2 leading-tight">
                                                                      {course.title}
                                                                  </p>
                                                                  <div className="flex gap-2 mt-2">
                                                                      <a href={course.url} target="_blank" rel="noopener noreferrer" 
                                                                          className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[10px] font-black uppercase text-center transition-colors">
                                                                          View Course
                                                                      </a>
                                                                      <button 
                                                                          onClick={() => handleAddCourseToLearning(course)}
                                                                          className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-black uppercase transition-colors flex items-center justify-center gap-1">
                                                                          <Zap className="w-3 h-3" /> Add to Learning
                                                                      </button>
                                                                  </div>
                                                             </div>
                                                         );
                                                    })}
                                                </div>
                                            </div>
                                        )}

                                        <button 
                                            onClick={handleSaveToProfile}
                                            disabled={!!selectedResumeId || analyzing}
                                            className="w-full py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-100 disabled:text-slate-400 text-white rounded-xl font-bold transition-all text-sm tracking-wide shadow-md flex items-center justify-center gap-2 mt-2"
                                        >
                                            <Save className="w-4 h-4" />
                                            {selectedResumeId ? "ALREADY IN PROFILE" : "SAVE TO MY PROFILE"}
                                        </button>
                                        <button 
                                            onClick={() => {
                                                if (typeof window !== 'undefined') {
                                                    sessionStorage.setItem('analyzer_jd', jd);
                                                    if (selectedResumeId) {
                                                        sessionStorage.setItem('analyzer_resume_id', selectedResumeId);
                                                    }
                                                }
                                                router.push('/student/interview/schedule');
                                            }}
                                            className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold transition-colors text-sm tracking-wide shadow-md">
                                            PROCEED TO ADAPTIVE INTERVIEW
                                        </button>
                                        <p className="text-xs text-center text-slate-500 font-medium mt-3">This will start your customized AI interview.</p>
                                    </div>

                                </div>
                            ) : (
                                <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
                                    <div className="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mb-4 text-slate-400">
                                        <FileText className="w-8 h-8" />
                                    </div>
                                    <p className="text-sm font-semibold tracking-wide text-slate-500">Awaiting candidate credentials.</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
                
                {/* Toast Notification */}
                {toast && (
                    <div className={`fixed bottom-8 right-8 px-6 py-4 rounded-xl shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4 duration-300 z-50 ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                        {toast.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                        <p className="font-bold text-sm tracking-wide">{toast.message}</p>
                    </div>
                )}
            </div>
        </SidebarLayout>
    );
}
