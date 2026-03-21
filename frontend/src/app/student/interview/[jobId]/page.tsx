"use client";

import SidebarLayout from "@/components/SidebarLayout";
import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Mic, Navigation, Star, FileText, CheckCircle2, Play, Square, Loader2, ArrowRight } from "lucide-react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function InterviewEnvironment() {
  const params = useParams();
  const router = useRouter();
  const jobId = params.jobId;
  const [job, setJob] = useState<any>(null);
  
  const [questions, setQuestions] = useState<string[]>([]);
  const [currentRound, setCurrentRound] = useState(0);

  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<any>(null);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const [warnings, setWarnings] = useState(0);

  const recognitionRef = useRef<any>(null);
  const prevTranscriptRef = useRef<string>("");
  const videoRef = useRef<HTMLVideoElement>(null);

  // Initialize Webcam
  useEffect(() => {
    async function setupCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Camera access denied", err);
      }
    }
    setupCamera();

    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
         const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
         tracks.forEach(t => t.stop());
      }
    }
  }, []);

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
        const res = await fetch("http://localhost:8000/api/jobs/public/", {
          headers: { "Authorization": `Bearer ${token}` }
        });
        if (res.ok) {
          const jobs = await res.json();
          const j = jobs.find((x: any) => String(x.id) === String(jobId));
          setJob(j);
          
          if (j) {
            const skills = Array.isArray(j.required_skills) ? j.required_skills : [];
            const q = [];
            q.push(`Hello! I'm your AI recruiter for the ${j.title} position. Please introduce yourself and give a brief overview of your background.`);
            
            // Chunk skills into pairs or triples so it asks them in manageable pieces
            for(let i=0; i<skills.length; i+=3) {
                const chunk = skills.slice(i, i+3);
                q.push(`Could you explain your practical experience and projects involving ${chunk.join(", ")}?`);
            }
            q.push("Thank you for your detailed answers. That concludes our interview questions. Please click Submit Interview when you are ready.");
            setQuestions(q);
            
            const q0 = q[0];
            const utterance = new SpeechSynthesisUtterance(q0);
            utterance.rate = 0.95;
            window.speechSynthesis.speak(utterance);
            
            const initText = `[AI Recruiter]: ${q0}\n[Candidate]: `;
            setTranscript(initText);
            prevTranscriptRef.current = initText;
          }
        }
      } catch (err) {
        console.error("Error loading job details", err);
      }
    }
    loadJob();
    
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [jobId]);

  const speak = (text: string) => {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.95;
      window.speechSynthesis.speak(utterance);
  };

  const nextQuestion = () => {
      if (currentRound < questions.length - 1) {
          const next = currentRound + 1;
          setCurrentRound(next);
          
          const updatedTranscript = prevTranscriptRef.current.trim() + `\n\n[AI Recruiter]: ${questions[next]}\n[Candidate]: `;
          setTranscript(updatedTranscript);
          prevTranscriptRef.current = updatedTranscript;

          speak(questions[next]);
      }
  };

  const toggleRecording = () => {
    if (!recording) {
      if (transcript.includes("For the MVP")) {
         prevTranscriptRef.current = `[AI Recruiter]: ${questions[currentRound]}\n[Candidate]: `;
         setTranscript(prevTranscriptRef.current);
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
          let updated = prevTranscriptRef.current;
          if (!updated.endsWith(" ")) updated += " ";
          updated += currentSessionTranscript;
          setTranscript(updated.trim());
        };

        recognition.onerror = (event: any) => {
          console.error("Speech recognition error:", event.error);
          alert("Microphone error: " + event.error + ". Make sure you clicked 'Allow' in your browser permissions!");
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
    if (!transcript.trim() || transcript.endsWith("[Candidate]:")) {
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
          interview_feedback: JSON.stringify(evaluation),
          resume_skills: [] // Standard payload
        })
      });

      if (res.ok) {
        router.push("/student/jobs?applied=true");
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

  if (!job || questions.length === 0) {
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
            <div className="bg-slate-900 rounded-3xl pb-24 flex flex-col aspect-video relative overflow-hidden shadow-2xl border-4 border-slate-800">
              
              {/* Webcam Feed */}
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                muted
                className="absolute inset-0 w-full h-full object-cover opacity-60"
              />
              
              <div className="absolute inset-0 bg-indigo-900/40 mix-blend-overlay pointer-events-none"></div>
              
              <div className="absolute top-6 right-6 flex items-center gap-2 px-3 py-1.5 bg-red-500/80 backdrop-blur-md rounded-full border border-red-400/50 shadow-lg z-20">
                  <div className="w-2 h-2 rounded-full bg-white animate-pulse"></div>
                  <span className="text-white text-xs font-bold tracking-widest uppercase">REC</span>
              </div>

              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex flex-col items-center justify-center z-10 pointer-events-none">
                <div className="w-20 h-20 bg-gradient-to-tr from-indigo-500 to-purple-500 rounded-full flex items-center justify-center animate-pulse shadow-[0_0_60px_-10px_rgba(99,102,241,0.5)] border-2 border-white/20">
                  <Mic className="w-8 h-8 text-white" />
                </div>
              </div>

              <div className="absolute inset-x-0 bottom-[88px] px-6 z-10 transition-all duration-300">
                <p className="text-white font-medium text-center text-sm bg-black/60 backdrop-blur-md p-4 rounded-2xl border border-white/10 shadow-2xl">
                  "{questions[currentRound]}"
                </p>
                <div className="text-center mt-3">
                    <span className="text-xs font-bold text-white/70 bg-black/50 px-3 py-1 rounded-full border border-white/10 shadow-xl backdrop-blur-md">
                        Round {currentRound + 1} of {questions.length}
                    </span>
                </div>
              </div>
              
              <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-3 px-6 z-20">
                <button 
                  onClick={toggleRecording}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-full font-bold transition-all shadow-lg text-sm ${
                    recording ? 'bg-red-500 hover:bg-red-600 text-white shadow-red-500/30' : 'bg-white hover:bg-indigo-50 text-slate-900 border border-slate-200'
                  }`}
                >
                  {recording ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4 ml-1" />}
                  {recording ? "Stop" : "Speak"}
                </button>

                {!recording && currentRound < questions.length - 1 && (
                     <button 
                        onClick={nextQuestion} 
                        className="flex animate-pulse items-center gap-2 px-5 py-2.5 rounded-full font-bold transition-all shadow-lg text-sm bg-indigo-600 hover:bg-indigo-700 text-white border border-indigo-500 shadow-indigo-500/40"
                     >
                         Next Question <ArrowRight className="w-4 h-4" />
                     </button>
                )}
              </div>
            </div>

            {/* Transcript Box */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col">
              <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-500" /> Live Transcript
              </h3>
              
              <textarea 
                className="w-full h-[300px] bg-slate-50 border border-slate-200 rounded-2xl p-4 text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none leading-relaxed cursor-not-allowed text-sm font-medium"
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
                disabled={currentRound < questions.length - 1 && transcript.trim() === ""}
                className={`w-full mt-4 flex justify-center items-center gap-2 py-4 rounded-xl font-bold text-sm transition-all shadow-sm ${
                  !transcript.trim() || evaluating 
                    ? "bg-slate-300 text-slate-500 cursor-not-allowed" 
                    : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-200"
                }`}
              >
                {evaluating ? (
                  <><Loader2 className="w-5 h-5 animate-spin" /> Evaluated by Gemini AI...</>
                ) : currentRound === questions.length - 1 ? (
                  "Submit Final Interview"
                ) : (
                  "Submit Interview Early"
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
