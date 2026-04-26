"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import SidebarLayout from "@/components/SidebarLayout";
import { 
    BarChart, 
    TrendingUp, 
    Target, 
    BookOpen, 
    Clock, 
    Award, 
    PlusCircle,
    ChevronRight,
    Map,
    Network,
    CheckCircle2,
    XCircle,
    Info,
    Loader2,
    Trash2
} from "lucide-react";

export default function LearningProgressPage() {
    const [roadmaps, setRoadmaps] = useState<any[]>([]);
    const [progress, setProgress] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    
    // Form for new roadmap
    const [showNewRoadmap, setShowNewRoadmap] = useState(false);
    const [targetRole, setTargetRole] = useState("");
    const [skillsTarget, setSkillsTarget] = useState("");

    // Quiz State
    const [activeQuizSkill, setActiveQuizSkill] = useState<string | null>(null);
    const [quizQuestions, setQuizQuestions] = useState<any[]>([]);
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [userAnswers, setUserAnswers] = useState<number[]>([]);
    const [quizStep, setQuizStep] = useState<'intro' | 'quiz' | 'result'>('intro');
    const [verifying, setVerifying] = useState(false);
    const [quizResult, setQuizResult] = useState<any>(null);


    const fetchData = async () => {
        setLoading(true);
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token) return;

        try {
            const rmRes = await fetch("http://localhost:8000/api/jobs/learning/roadmaps/", {
                headers: { "Authorization": `Bearer ${token}` }
            });
            const prRes = await fetch("http://localhost:8000/api/jobs/learning/progress/", {
                headers: { "Authorization": `Bearer ${token}` }
            });
            if (rmRes.ok) {
                const d = await rmRes.json();
                setRoadmaps(d.roadmaps || []);
            }
            if (prRes.ok) {
                setProgress(await prRes.json());
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleGenerateRoadmap = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!targetRole || !skillsTarget) return;

        const skillsArray = skillsTarget.split(",").map(s => s.trim()).filter(s => s.length > 0);
        
        setGenerating(true);
        const { data: { session } } = await supabase.auth.getSession();
        try {
            const res = await fetch("http://localhost:8000/api/jobs/learning/roadmaps/", {
                method: "POST",
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${session?.access_token}` 
                },
                body: JSON.stringify({
                    target_role: targetRole,
                    skills: skillsArray
                })
            });
            if (res.ok) {
                setShowNewRoadmap(false);
                setTargetRole("");
                setSkillsTarget("");
                await fetchData();
            } else {
                alert("Failed to generate roadmap.");
            }
        } catch (err) {
            alert("Error generating roadmap.");
        } finally {
            setGenerating(false);
        }
    };

    const handleStartQuiz = async (skill: string) => {
        setActiveQuizSkill(skill);
        setQuizStep('intro');
        setQuizQuestions([]);
        setCurrentQuestionIndex(0);
        setUserAnswers([]);
        setQuizResult(null);

        const { data: { session } } = await supabase.auth.getSession();
        try {
            const res = await fetch("http://localhost:8000/api/jobs/learning/verify/quiz/", {
                method: "POST",
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${session?.access_token}` 
                },
                body: JSON.stringify({ skill })
            });
            if (res.ok) {
                const data = await res.json();
                setQuizQuestions(data.questions);
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleAnswerQuestion = (index: number) => {
        const nextAnswers = [...userAnswers, index];
        setUserAnswers(nextAnswers);
        if (currentQuestionIndex + 1 < quizQuestions.length) {
            setCurrentQuestionIndex(currentQuestionIndex + 1);
        } else {
            submitQuiz(nextAnswers);
        }
    };

    const handleDeleteRoadmap = async (id: number) => {
        if (!confirm("Are you sure you want to delete this roadmap?")) return;
        
        const { data: { session } } = await supabase.auth.getSession();
        try {
            const res = await fetch(`http://localhost:8000/api/jobs/learning/roadmaps/${id}/`, {
                method: "DELETE",
                headers: { 
                    "Authorization": `Bearer ${session?.access_token}` 
                }
            });
            if (res.ok) {
                await fetchData();
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleUpdateNodeStatus = async (roadmapId: number, nodeId: string, newStatus: string) => {
        const { data: { session } } = await supabase.auth.getSession();
        try {
            const res = await fetch("http://localhost:8000/api/jobs/learning/roadmap/update-node/", {
                method: "POST",
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${session?.access_token}` 
                },
                body: JSON.stringify({
                    roadmap_id: roadmapId,
                    node_id: nodeId,
                    status: newStatus
                })
            });
            if (res.ok) {
                await fetchData();
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleTrackHours = async (skill: string) => {
        const { data: { session } } = await supabase.auth.getSession();
        try {
            await fetch("http://localhost:8000/api/jobs/learning/progress/", {
                method: "POST",
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${session?.access_token}` 
                },
                body: JSON.stringify({
                    skill_name: skill,
                    hours_added: 1,
                    mastery_increase: 2
                })
            });
            await fetchData();
        } catch (err) {
            console.error(err);
        }
    };

    const submitQuiz = async (answers: number[]) => {
        setQuizStep('result');
        setVerifying(true);
        
        let correctCount = 0;
        quizQuestions.forEach((q, i) => {
            if (q.correct_index === answers[i]) correctCount++;
        });
        const score = Math.round((correctCount / quizQuestions.length) * 100);

        const { data: { session } } = await supabase.auth.getSession();
        try {
            const res = await fetch("http://localhost:8000/api/jobs/learning/verify/submit/", {
                method: "POST",
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${session?.access_token}` 
                },
                body: JSON.stringify({ 
                    skill_name: activeQuizSkill,
                    score: score
                })
            });
            if (res.ok) {
                const data = await res.json();
                setQuizResult(data);
                if (data.status === 'passed') {
                    await fetchData(); // Refresh progress
                }
            }
        } catch (err) {
            console.error(err);
        } finally {
            setVerifying(false);
        }
    };

    // Calculate aggregated stats
    const totalHours = progress.reduce((acc, curr) => acc + curr.learning_hours, 0);
    const avgMastery = progress.length > 0 
        ? Math.round(progress.reduce((acc, curr) => acc + curr.mastery_level, 0) / progress.length)
        : 0;

    return (
        <SidebarLayout>
            <div className="p-4 sm:p-8 font-sans bg-slate-50 min-h-screen">
                <div className="max-w-6xl mx-auto space-y-8">
                    
                    {/* Header */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                                <BarChart className="w-8 h-8 text-indigo-600" />
                                Learning & Progress
                            </h1>
                            <p className="text-slate-500 mt-2 font-medium">Track your skill mastery and personalized AI learning roadmaps.</p>
                        </div>
                        <div className="flex gap-3">
                            <Link 
                                href="/student/learning/graph"
                                className="bg-slate-900 hover:bg-black text-white px-6 py-3 rounded-xl font-bold transition-all shadow-md flex items-center gap-2 border border-white/5"
                            >
                                <Network className="w-5 h-5 text-indigo-400" />
                                Skill Graph
                            </Link>
                            <button 
                                onClick={() => setShowNewRoadmap(!showNewRoadmap)}
                                className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl font-bold transition-all shadow-md flex items-center gap-2"
                            >
                                <PlusCircle className="w-5 h-5" />
                                New Roadmap
                            </button>
                        </div>
                    </div>

                    {/* Quick Stats Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
                            <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
                                <TrendingUp className="w-7 h-7" />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Avg Mastery</p>
                                <p className="text-3xl font-black text-slate-900">{avgMastery}%</p>
                            </div>
                        </div>
                        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
                            <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
                                <Clock className="w-7 h-7" />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Total Hours</p>
                                <p className="text-3xl font-black text-slate-900">{totalHours}h</p>
                            </div>
                        </div>
                        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
                            <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center">
                                <Award className="w-7 h-7" />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Skills Tracked</p>
                                <p className="text-3xl font-black text-slate-900">{progress.length}</p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        {/* Progress Dashboard */}
                        <div className="lg:col-span-1 space-y-6">
                            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-full">
                                <h2 className="text-xl font-bold flex items-center gap-2 mb-6 text-slate-900">
                                    <Target className="w-6 h-6 text-indigo-500" />
                                    Skill Progress
                                </h2>
                                
                                {loading && progress.length === 0 ? (
                                    <div className="animate-pulse space-y-4">
                                        {[1,2,3].map(i => <div key={i} className="h-16 bg-slate-100 rounded-xl"></div>)}
                                    </div>
                                ) : progress.length === 0 ? (
                                    <div className="text-center py-10 bg-slate-50 border border-slate-200 border-dashed rounded-xl">
                                        <p className="text-sm text-slate-500 font-medium">No progress tracked yet. Complete challenges or consume courses to start tracking.</p>
                                    </div>
                                ) : (
                                    <div className="space-y-5">
                                        {progress.map((p, idx) => (
                                            <div key={idx} className="space-y-2 p-3 hover:bg-slate-50 rounded-xl transition-colors group">
                                                <div className="flex justify-between items-end">
                                                    <div>
                                                        <span className="font-bold text-slate-700 text-sm">{p.skill_name}</span>
                                                        <p className="text-[10px] text-slate-400 font-medium">Last practiced: {new Date(p.last_practiced).toLocaleDateString()}</p>
                                                    </div>
                                                    <div className="flex flex-col items-end gap-1">
                                                        <span className="text-xs font-bold text-slate-400">{p.mastery_level}%</span>
                                                        {p.mastery_level < 100 && (
                                                            <button 
                                                                onClick={() => handleStartQuiz(p.skill_name)}
                                                                className="text-[9px] font-black uppercase tracking-widest text-indigo-600 hover:text-indigo-800 opacity-0 group-hover:opacity-100 transition-all flex items-center gap-1"
                                                            >
                                                                <CheckCircle2 className="w-3 h-3" />
                                                                Verify
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                                    <div 
                                                        className={`h-full rounded-full transition-all duration-1000 ${
                                                            p.mastery_level >= 80 ? 'bg-emerald-500' :
                                                            p.mastery_level >= 40 ? 'bg-indigo-500' : 'bg-amber-500'
                                                        }`}
                                                        style={{ width: `${p.mastery_level}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))}

                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Roadmaps */}
                        <div className="lg:col-span-2 space-y-6">
                            
                            {showNewRoadmap && (
                                <form onSubmit={handleGenerateRoadmap} className="bg-white p-6 rounded-2xl border border-indigo-200 shadow-lg mb-8 animate-in fade-in slide-in-from-top-4">
                                    <h3 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
                                        <Map className="w-5 h-5 text-indigo-600" />
                                        Generate AI Learning Roadmap
                                    </h3>
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Target Role</label>
                                            <input 
                                                required
                                                type="text" 
                                                value={targetRole}
                                                onChange={e => setTargetRole(e.target.value)}
                                                placeholder="e.g. Frontend Developer" 
                                                className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold placeholder:text-slate-400"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Skills to Mastery (comma separated)</label>
                                            <input 
                                                required
                                                type="text" 
                                                value={skillsTarget}
                                                onChange={e => setSkillsTarget(e.target.value)}
                                                placeholder="e.g. React, TypeScript, Next.js" 
                                                className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold placeholder:text-slate-400"
                                            />
                                        </div>
                                        <div className="flex gap-3 justify-end pt-2">
                                            <button 
                                                type="button" 
                                                onClick={() => setShowNewRoadmap(false)}
                                                className="px-6 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-colors"
                                            >
                                                Cancel
                                            </button>
                                            <button 
                                                type="submit" 
                                                disabled={generating}
                                                className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-md transition-colors disabled:opacity-50 flex items-center gap-2"
                                            >
                                                {generating ? (
                                                    <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></div> Generating...</>
                                                ) : "Generate"}
                                            </button>
                                        </div>
                                    </div>
                                </form>
                            )}

                            {loading && roadmaps.length === 0 ? (
                                <div className="animate-pulse space-y-6">
                                    {[1, 2].map(i => <div key={i} className="h-64 bg-slate-100 rounded-2xl border border-slate-200"></div>)}
                                </div>
                            ) : roadmaps.length === 0 ? (
                                <div className="text-center py-20 bg-white border border-slate-200 rounded-2xl shadow-sm">
                                    <Map className="w-16 h-16 text-slate-200 mx-auto mb-4" />
                                    <h3 className="text-xl font-bold text-slate-900">No Roadmaps Found</h3>
                                    <p className="text-slate-500 mt-2 font-medium">Create an AI-powered roadmap to reach your dream role.</p>
                                    <button 
                                        onClick={() => setShowNewRoadmap(true)}
                                        className="mt-6 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 px-6 py-3 rounded-xl font-bold transition-all border border-indigo-200"
                                    >
                                        Create Roadmap
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-8">
                                    {roadmaps.map((rm) => (
                                        <div key={rm.id} className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                                            <div className="bg-indigo-900 px-6 py-5 flex items-center justify-between">
                                                <div className="flex-1">
                                                    <p className="text-indigo-200 text-[10px] font-black uppercase tracking-widest mb-1">Target Role: {rm.target_role}</p>
                                                    <h3 className="text-xl font-black text-white tracking-tight">{rm.title}</h3>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <button 
                                                       onClick={() => handleDeleteRoadmap(rm.id)}
                                                       className="p-2 bg-white/10 hover:bg-rose-500/30 text-white/40 hover:text-rose-400 rounded-xl transition-all border border-white/10"
                                                       title="Delete Roadmap"
                                                    >
                                                       <Trash2 className="w-4 h-4" />
                                                    </button>
                                                    <div className="w-12 h-12 rounded-full bg-indigo-800 flex items-center justify-center border border-indigo-700/50 shadow-inner">
                                                        <BookOpen className="w-6 h-6 text-indigo-300" />
                                                    </div>
                                                </div>
                                            </div>
                                            
                                            <div className="p-6">
                                                <div className="flex flex-wrap gap-2 mb-8">
                                                    {rm.skills_covered?.map((s: string, idx: number) => (
                                                        <span key={idx} className="px-3 py-1 bg-slate-100 text-slate-600 rounded-lg text-xs font-bold border border-slate-200">
                                                            {s}
                                                        </span>
                                                    ))}
                                                </div>

                                                {/* Timeline milestones */}
                                                <div className="relative pl-6 space-y-8 before:absolute before:inset-y-0 before:left-[11px] before:w-0.5 before:bg-slate-200">
                                                    {rm.nodes?.map((node: any, idx: number) => (
                                                        <div key={idx} className="relative">
                                                            <div className={`absolute -left-[30px] w-6 h-6 rounded-full border-4 border-white ${
                                                                node.status === 'completed' ? 'bg-emerald-500' :
                                                                node.status === 'in_progress' ? 'bg-indigo-500 shrink-0' : 'bg-slate-300'
                                                            } shadow-sm z-10 flex items-center justify-center mt-1`} />
                                                            
                                                            <div className={`bg-slate-50 border ${node.status === 'in_progress' ? 'border-indigo-200' : node.status === 'completed' ? 'border-emerald-100 bg-emerald-50/20' : 'border-slate-200'} rounded-2xl p-5 hover:shadow-md transition-shadow relative`}>
                                                                 <div className="flex justify-between items-start mb-2">
                                                                     <h4 className="text-lg font-bold text-slate-900">{node.title}</h4>
                                                                     <div className="flex gap-2">
                                                                         {node.status !== 'completed' ? (
                                                                             <button 
                                                                                 onClick={() => handleUpdateNodeStatus(rm.id, node.id, 'completed')}
                                                                                 className="text-[10px] font-black uppercase tracking-widest text-emerald-600 hover:text-emerald-700 bg-white px-3 py-1 rounded-lg border border-emerald-100 shadow-sm"
                                                                             >
                                                                                 Mark Complete
                                                                             </button>
                                                                         ) : (
                                                                             <span className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-emerald-600">
                                                                                 <CheckCircle2 className="w-3 h-3" /> Done
                                                                             </span>
                                                                         )}
                                                                     </div>
                                                                 </div>
                                                                 <p className="text-sm text-slate-600 mb-4 font-medium leading-relaxed">{node.description}</p>
                                                                 
                                                                 {node.courses && node.courses.length > 0 && (
                                                                     <div className="flex flex-col gap-2">
                                                                         <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Curated Resources</p>
                                                                         {node.courses.map((course: any, cidx: number) => (
                                                                             <div key={cidx} className="group flex flex-col sm:flex-row sm:items-center gap-3 bg-white p-3 rounded-xl border border-slate-200 hover:border-indigo-300 hover:shadow-sm transition-all">
                                                                                 <div className="flex-1">
                                                                                     <p className="text-xs font-bold text-slate-800 group-hover:text-indigo-600 transition-colors line-clamp-1">{course.title}</p>
                                                                                 </div>
                                                                                 <div className="flex items-center gap-2 sm:ml-auto">
                                                                                     <button 
                                                                                        onClick={() => handleTrackHours(node.skills[0] || 'General')}
                                                                                        className="px-3 py-1 bg-indigo-50 text-indigo-600 rounded text-[9px] font-black uppercase border border-indigo-100 hover:bg-indigo-600 hover:text-white transition-all"
                                                                                     >
                                                                                        Start Learning
                                                                                     </button>
                                                                                     <a href={course.url} target="_blank" rel="noopener noreferrer" className="p-1.5 bg-slate-50 text-slate-400 hover:text-indigo-600 rounded-lg transition-colors">
                                                                                        <ChevronRight className="w-4 h-4" />
                                                                                     </a>
                                                                                 </div>
                                                                             </div>
                                                                         ))}
                                                                     </div>
                                                                 )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                </div>
            </div>

            {/* Quiz Modal */}
            {activeQuizSkill && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden animate-in slide-in-from-bottom-8 duration-300">
                        {quizStep === 'intro' ? (
                            <div className="p-8 text-center space-y-6">
                                <div className="w-20 h-20 bg-indigo-50 text-indigo-600 rounded-3xl flex items-center justify-center mx-auto shadow-inner">
                                    <Target className="w-10 h-10" />
                                </div>
                                <div>
                                    <h3 className="text-2xl font-black text-slate-900 tracking-tight">Verify Mastery: {activeQuizSkill}</h3>
                                    <p className="text-slate-500 mt-2 font-medium">To increase your mastery level, you must pass a quick 5-question technical quiz with at least 80% accuracy.</p>
                                </div>
                                <div className="bg-amber-50 p-4 rounded-2xl border border-amber-200 flex gap-3 text-left">
                                    <Info className="w-5 h-5 text-amber-600 shrink-0" />
                                    <p className="text-xs text-amber-800 font-medium leading-relaxed">
                                        The quiz is generated by AI specifically for this skill. You'll have one attempt per session.
                                    </p>
                                </div>
                                <div className="flex gap-3">
                                    <button 
                                        onClick={() => setActiveQuizSkill(null)}
                                        className="flex-1 py-4 rounded-2xl font-bold text-slate-500 hover:bg-slate-100 transition-colors"
                                    >
                                        Maybe Later
                                    </button>
                                    <button 
                                        onClick={() => setQuizStep('quiz')}
                                        disabled={quizQuestions.length === 0}
                                        className="flex-1 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold shadow-lg shadow-indigo-200 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                                    >
                                        {quizQuestions.length === 0 ? <Loader2 className="w-5 h-5 animate-spin" /> : "Start Quiz"}
                                    </button>
                                </div>
                            </div>
                        ) : quizStep === 'quiz' ? (
                            <div className="p-8 space-y-8">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600">Question {currentQuestionIndex + 1} of {quizQuestions.length}</span>
                                    <div className="h-1.5 w-32 bg-slate-100 rounded-full overflow-hidden">
                                        <div 
                                            className="h-full bg-indigo-600 transition-all duration-300"
                                            style={{ width: `${((currentQuestionIndex + 1) / quizQuestions.length) * 100}%` }}
                                        />
                                    </div>
                                </div>
                                <div className="space-y-6">
                                    <h4 className="text-xl font-bold text-slate-900 leading-tight">
                                        {quizQuestions[currentQuestionIndex]?.question}
                                    </h4>
                                    <div className="grid grid-cols-1 gap-3">
                                        {quizQuestions[currentQuestionIndex]?.options.map((opt: string, i: number) => (
                                            <button 
                                                key={i}
                                                onClick={() => handleAnswerQuestion(i)}
                                                className="w-full text-left p-5 rounded-2xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 transition-all group"
                                            >
                                                <div className="flex items-center gap-4">
                                                    <span className="w-8 h-8 rounded-lg bg-slate-100 group-hover:bg-indigo-100 flex items-center justify-center text-xs font-black text-slate-500 group-hover:text-indigo-600 transition-colors">
                                                        {String.fromCharCode(65 + i)}
                                                    </span>
                                                    <span className="text-sm font-semibold text-slate-700 group-hover:text-slate-900">{opt}</span>
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="p-8 text-center space-y-6">
                                {verifying ? (
                                    <div className="py-12 space-y-4">
                                        <div className="w-16 h-16 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin mx-auto" />
                                        <p className="text-sm font-bold text-slate-500">Evaluating your answers...</p>
                                    </div>
                                ) : quizResult?.status === 'passed' ? (
                                    <>
                                        <div className="w-20 h-20 bg-emerald-50 text-emerald-600 rounded-3xl flex items-center justify-center mx-auto">
                                            <CheckCircle2 className="w-10 h-10" />
                                        </div>
                                        <div>
                                            <h3 className="text-2xl font-black text-slate-900 tracking-tight">Congratulations!</h3>
                                            <p className="text-slate-500 mt-2 font-medium">{quizResult.message}</p>
                                        </div>
                                        <div className="py-6">
                                            <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">New Mastery Level</div>
                                            <div className="text-5xl font-black text-emerald-600">{quizResult.new_mastery}%</div>
                                        </div>
                                        <button 
                                            onClick={() => setActiveQuizSkill(null)}
                                            className="w-full py-4 bg-slate-900 hover:bg-black text-white rounded-2xl font-bold shadow-lg transition-all"
                                        >
                                            Done
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <div className="w-20 h-20 bg-rose-50 text-rose-600 rounded-3xl flex items-center justify-center mx-auto">
                                            <XCircle className="w-10 h-10" />
                                        </div>
                                        <div>
                                            <h3 className="text-2xl font-black text-slate-900 tracking-tight">Keep Practicing!</h3>
                                            <p className="text-slate-500 mt-2 font-medium">{quizResult?.message || "You didn't reach the required 80% to verify mastery."}</p>
                                        </div>
                                        <div className="py-8 bg-slate-50 rounded-3xl">
                                            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-2">Next Steps</p>
                                            <p className="text-sm font-semibold text-slate-700">Check your Roadmap for recommended courses before trying again.</p>
                                        </div>
                                        <button 
                                            onClick={() => setActiveQuizSkill(null)}
                                            className="w-full py-4 bg-slate-900 hover:bg-black text-white rounded-2xl font-bold transition-all"
                                        >
                                            Back to Dashboard
                                        </button>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </SidebarLayout>
    );
}
