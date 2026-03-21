"use client";

import SidebarLayout from "@/components/SidebarLayout";
import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Mic, Navigation, Star, FileText, CheckCircle2, Play, Square, Loader2 } from "lucide-react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function InterviewEnvironment() {
  const params = useParams();
  const router = useRouter();
  const jobId = params.jobId;
  const [job, setJob] = useState<any>(null);
  
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<any>(null);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const [warnings, setWarnings] = useState(0);

  const recognitionRef = useRef<any>(null);
  const prevTranscriptRef = useRef<string>("");

  // Tab Switching Proctoring
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && !evaluation && job) {
         setWarnings((prev) => prev + 1);
         alert("SECURITY WARNING: You have left the interview tab. Tab switching is strictly prohibited and is being recorded.");
      }
    };
    
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [evaluation, job]);

  useEffect(() => {
    async function loadJob() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        // Re-using the company detail view as a global load is missing, 
        // but for MVP public job list can be filtered or just mock it.
        // I will just fetch the public jobs and find it:
        const res = await fetch("http://localhost:8000/api/jobs/public/", {
          headers: { "Authorization": `Bearer ${token}` }
        });
        if (res.ok) {
          const jobs = await res.json();
          const j = jobs.find((x: any) => String(x.id) === String(jobId));
          setJob(j);
          
          // Auto-read the script when job loads
          if (j) {
            const skillsText = Array.isArray(j.required_skills) ? j.required_skills.join(", ") : j.required_skills;
            const textToSpeak = `Hello! I'm your AI recruiter for the ${j.title} position. Please introduce yourself and explain your experience with ${skillsText}.`;
            const utterance = new SpeechSynthesisUtterance(textToSpeak);
            utterance.rate = 0.95;
            window.speechSynthesis.speak(utterance);
          }
        }
      } catch (err) {
        console.error("Error loading job details", err);
      }
    }
    loadJob();
    
    return () => {
      // Cleanup speech if component unmounts
      window.speechSynthesis.cancel();
    };
  }, [jobId]);

  const toggleRecording = () => {
    if (!recording) {
      if (transcript.includes("For the MVP")) {
         prevTranscriptRef.current = "";
         setTranscript("");
      } else {
         prevTranscriptRef.current = transcript;
      }
      
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
         alert("Speech recognition is not supported in this browser. Please type your answer.");
         return;
      }
      
      try {
        if (recognitionRef.current) {
          recognitionRef.current.stop();
        }
        
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        
        recognition.onresult = (event: any) => {
          let currentSessionTranscript = "";
          for (let i = 0; i < event.results.length; i++) {
            currentSessionTranscript += event.results[i][0].transcript;
          }
          setTranscript((prevTranscriptRef.current + " " + currentSessionTranscript).trim());
        };

        recognition.onerror = (event: any) => {
          console.error("Speech recognition error:", event.error);
          alert("Microphone error: " + event.error + ".");
          setRecording(false);
        };

        recognition.onend = () => {
          setRecording(false);
        };

        recognition.start();
        recognitionRef.current = recognition;
        setRecording(true);
      } catch (e: any) {
        console.error(e);
        alert("Could not start speech recognition: " + e.message);
      }
    } else {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setRecording(false);
    }
  };

  const submitInterview = async () => {
    if (!transcript.trim()) {
      alert("Please provide an answer before submitting.");
      return;
    }
    setEvaluating(true);
    setError("");
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const res = await fetch("http://localhost:8000/api/jobs/evaluate-interview/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          job_id: jobId,
          transcript: transcript
        })
      });

      if (res.ok) {
        const data = await res.json();
        setEvaluation(data);
      } else {
        const d = await res.json();
        setError(d.error || "Evaluation failed");
      }
    } catch (err) {
      setError("Network error");
      console.error(err);
    } finally {
      setEvaluating(false);
    }
  };

  const applyToJob = async () => {
    if (!evaluation) return;
    setApplying(true);
    setError("");

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const res = await fetch("http://localhost:8000/api/jobs/apply/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          job: jobId,
          resume_match_score: 95, // Hardcoded for demo, normally passed from matching step
          interview_score: evaluation.interview_score,
          interview_feedback: evaluation,
          resume_skills: ["React", "Python"] // Hardcoded for demo
        })
      });

      if (res.ok) {
        router.push("/jobs?applied=true");
      } else {
        const data = await res.json();
        setError(data[0] || "Failed to apply");
      }
    } catch (err: any) {
      setError(err.message || "Network Error");
    } finally {
      setApplying(false);
    }
  };

  if (!job) {
    return (
      <SidebarLayout>
        <div className="flex items-center justify-center min-h-screen">
          <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
        </div>
      </SidebarLayout>
    );
  }

  return (
    <SidebarLayout>
      <div className="p-8 max-w-5xl mx-auto min-h-screen">
        <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-2 tracking-tight">AI Interview Room</h1>
        <p className="text-lg text-slate-500 mb-8 font-medium">Position: <span className="text-slate-900 font-bold">{job.title}</span> at {job.company_name}</p>

        {error && <div className="mb-6 p-4 bg-red-50 text-red-600 rounded-xl font-medium border border-red-100">{error}</div>}

        {!evaluation ? (
          <div className="grid md:grid-cols-2 gap-8">
            {/* AI Video/Audio Agent Box */}
            <div className="bg-slate-900 rounded-3xl p-8 flex flex-col items-center justify-center aspect-video relative overflow-hidden shadow-2xl border-4 border-slate-800">
              <div className="absolute inset-0 bg-indigo-900/20 mix-blend-overlay"></div>
              
              <div className="relative z-10 w-24 h-24 bg-gradient-to-tr from-indigo-500 to-purple-500 rounded-full flex items-center justify-center animate-pulse shadow-[0_0_60px_-10px_rgba(99,102,241,0.5)]">
                <Mic className="w-10 h-10 text-white" />
              </div>
              <p className="relative z-10 text-white/80 font-medium mt-6 pb-16 text-center text-sm px-8">
                "Hello! I'm your AI recruiter for the {job.title} position. Please introduce yourself and explain your experience with {Array.isArray(job.required_skills) ? job.required_skills.join(", ") : job.required_skills}."
              </p>
              
              <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-4">
                <button 
                  onClick={toggleRecording}
                  className={`flex items-center gap-2 px-6 py-2.5 rounded-full font-bold transition-all shadow-lg text-sm ${
                    recording ? 'bg-red-500 hover:bg-red-600 text-white shadow-red-500/30' : 'bg-white hover:bg-indigo-50 text-slate-900'
                  }`}
                >
                  {recording ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4 ml-1" />}
                  {recording ? "Stop Recording" : "Start Recording"}
                </button>
              </div>
            </div>

            {/* Transcript Box */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col">
              <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-500" /> Live Transcript
              </h3>
              
              <textarea 
                className="w-full flex-1 bg-slate-50 border border-slate-200 rounded-2xl p-4 text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none leading-relaxed cursor-not-allowed"
                placeholder="🎤 Your voice will automatically be transcribed here. (Typing is disabled to ensure interview integrity)"
                value={transcript}
                readOnly
                onPaste={(e) => {
                  e.preventDefault();
                  alert("SECURITY WARNING: Pasting answers is strictly prohibited.");
                }}
              />

              {warnings > 0 && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm font-bold flex items-center justify-between">
                  <span>Tab Switch Warnings: {warnings}</span>
                </div>
              )}

              <button 
                onClick={submitInterview}
                className={`w-full mt-4 flex justify-center items-center gap-2 py-4 rounded-xl font-bold text-lg transition-all shadow-sm ${
                  !transcript.trim() || evaluating 
                    ? "bg-slate-300 text-slate-500 cursor-not-allowed" 
                    : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-200"
                }`}
              >
                {evaluating ? (
                  <><Loader2 className="w-5 h-5 animate-spin" /> Evaluating with Gemini...</>
                ) : (
                  "Submit Interview"
                )}
              </button>
            </div>
          </div>
        ) : (
          /* --- EVALUATION RESULTS --- */
          <div className="max-w-3xl mx-auto bg-white rounded-3xl p-10 border border-slate-200 shadow-xl text-center">
            
            <div className="mb-8">
              <h2 className="text-lg uppercase tracking-widest font-bold text-slate-400 mb-6">AI Evaluation Complete</h2>
              
              <div className="relative w-48 h-48 mx-auto flex items-center justify-center">
                 <svg className="w-full h-full transform -rotate-90">
                    <circle cx="96" cy="96" r="88" className="stroke-slate-100" strokeWidth="16" fill="transparent" />
                    <circle 
                      cx="96" cy="96" r="88" 
                      className={`transition-all duration-1000 ease-out ${
                        evaluation.interview_score >= 80 ? 'stroke-green-500' :
                        evaluation.interview_score >= 50 ? 'stroke-amber-500' : 'stroke-red-500'
                      }`} 
                      strokeWidth="16" fill="transparent" 
                      strokeDasharray="552.9"
                      strokeDashoffset={552.9 - (552.9 * evaluation.interview_score) / 100}
                    />
                 </svg>
                 <div className="absolute flex flex-col items-center">
                    <span className="text-5xl font-black text-slate-900">{evaluation.interview_score}</span>
                    <span className="text-sm font-bold text-slate-400">/ 100</span>
                 </div>
              </div>
            </div>

            <div className="bg-slate-50 p-6 rounded-2xl mb-8 text-left border border-slate-100">
              <h4 className="text-sm font-bold text-indigo-600 uppercase tracking-widest mb-2 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4"/> Feedback
              </h4>
              <p className="text-slate-700 font-medium leading-relaxed">{evaluation.feedback}</p>
              
              <div className="mt-4 pt-4 border-t border-slate-200 flex justify-between items-center">
                <span className="text-sm font-bold text-slate-500">AI Placement Recommendation</span>
                <span className={`px-4 py-1.5 rounded-lg text-sm font-bold ${
                  evaluation.recommendation.toLowerCase().includes('not') 
                    ? 'bg-red-100 text-red-700' 
                    : 'bg-green-100 text-green-700'
                }`}>
                  {evaluation.recommendation}
                </span>
              </div>
            </div>

            <button 
              onClick={applyToJob}
              disabled={applying}
              className="w-full sm:w-auto inline-flex justify-center items-center gap-2 bg-slate-900 hover:bg-black text-white px-12 py-4 rounded-xl font-bold text-lg transition-all shadow-xl shadow-slate-900/20 disabled:opacity-50"
            >
              {applying ? <Loader2 className="w-6 h-6 animate-spin"/> : <Navigation className="w-6 h-6" />}
              {applying ? "Submitting Application..." : "Submit Formal Application"}
            </button>
          </div>
        )}
      </div>
    </SidebarLayout>
  );
}
