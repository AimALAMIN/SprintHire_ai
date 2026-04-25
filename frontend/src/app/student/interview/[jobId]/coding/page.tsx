"use client";

import { useEffect, useState } from "react";
import SidebarLayout from "@/components/SidebarLayout";
import LiveCodingEditor from "@/components/LiveCodingEditor";
import ProblemPanel from "@/components/ProblemPanel";
import { useParams, useRouter } from "next/navigation";
import { Camera, AlertTriangle } from "lucide-react";
import { supabase } from "@/lib/supabase";

import { evaluateSolution, TestCase } from "@/services/evaluator";

export default function CodingRound() {
  const params = useParams();
  const router = useRouter();
  
  // Dummy Proctoring state placeholder since we decouple the video elements here
  // In phase 6, these flags will be linked directly back into face-api
  // Proctoring/UI States
  const [warnings, setWarnings] = useState(0);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [challenge, setChallenge] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch the dynamic problem
  useEffect(() => {
    const fetchChallenge = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(`http://localhost:8000/api/jobs/coding-challenge/?job_id=${params.jobId}`, {
           headers: { "Authorization": `Bearer ${session?.access_token}` }
        });
        if (res.ok) {
           const data = await res.json();
           setChallenge(data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchChallenge();
  }, [params.jobId]);

  const handleSolutionComplete = async (code: string, language: string) => {
    if (!challenge) return;
    setIsEvaluating(true);
    try {
      const hiddenTestCases = challenge.hidden_test_cases || [];
      const result = await evaluateSolution(language, code, hiddenTestCases, "solve");
      // Read transcript passed from previous screen (if saved locally)
      const transcript = sessionStorage.getItem("interview_transcript") || "No voice transcript. Coding test only.";

      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      // 1. Get Combined AI Evaluation
      const evalRes = await fetch("http://localhost:8000/api/jobs/evaluate-combined/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          job_id: params.jobId as string,
          transcript: transcript,
          candidate_code: code,
          coding_score: result.score
        })
      });

      if (!evalRes.ok) throw new Error("Failed to evaluate combined scores");
      const evalData = await evalRes.json();

      // 2. Submit Final Application
      const applyRes = await fetch("http://localhost:8000/api/jobs/apply/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          job: params.jobId as string,
          coding_score: result.score,
          interview_score: evalData.overall_interview_score || 0,
          interview_feedback: evalData,
          transcript: transcript,
          candidate_code: code
        })
      });

      if (applyRes.ok) {
         sessionStorage.removeItem("interview_transcript");
         router.push("/student/jobs/?applied=true");
      } else {
         const errData = await applyRes.json();
         alert(errData[0] || "Failed to submit final application");
      }
    } catch (err: any) {
      alert(err.message || "Error evaluating logic");
    } finally {
      setIsEvaluating(false);
    }
  };

  return (
    <SidebarLayout>
      <div className="h-[90vh] flex gap-4 p-4 font-sans bg-slate-950">
        
        {/* Left Panel: Problem Statement */}
        <div className="w-1/3 min-w-[350px] flex flex-col h-full gap-4">
          
          {/* Active Proctoring Indicator (Mini) */}
          <div className="bg-slate-900 border border-indigo-500/30 p-3 rounded-2xl flex items-center justify-between shadow-xl">
             <div className="flex items-center gap-3">
               <div className="relative">
                 <Camera className="w-5 h-5 text-indigo-400" />
                 <div className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-500 rounded-full animate-pulse border border-slate-900" />
               </div>
               <div>
                 <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Proctoring Active</p>
                 <p className="text-xs text-slate-400">Eye & Tab Tracking Enabled</p>
               </div>
             </div>
             
             <div className="px-3 py-1 bg-white/5 rounded font-mono text-xs text-white tabular-nums border border-white/5">
                45:00
             </div>
          </div>
          
          <div className="flex-1 overflow-hidden">
             {isLoading ? (
               <div className="h-full flex items-center justify-center text-slate-400">Loading problem...</div>
             ) : (
               <ProblemPanel problem={challenge || undefined} />
             )}
          </div>
        </div>

        {/* Right Panel: Code Editor */}
        <div className="flex-1 h-full relative">
           {warnings > 0 && (
             <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-red-600/90 backdrop-blur text-white px-4 py-2 rounded-full text-xs font-bold shadow-2xl flex items-center gap-2 border border-red-400">
                <AlertTriangle className="w-4 h-4" />
                Security Warning: Tab switch detected. Strike {warnings}/3.
             </div>
           )}
           <LiveCodingEditor onComplete={handleSolutionComplete} />
        </div>
      </div>
    </SidebarLayout>
  );
}
