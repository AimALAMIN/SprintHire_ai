"use client";

import { useEffect, useState } from "react";
import SidebarLayout from "@/components/SidebarLayout";
import LiveCodingEditor from "@/components/LiveCodingEditor";
import ProblemPanel from "@/components/ProblemPanel";
import { useParams, useRouter } from "next/navigation";
import { Camera, AlertTriangle, CheckCircle2, Trophy, Code2, Mic, Brain, ArrowRight, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { evaluateSolution } from "@/services/evaluator";

interface FinalResult {
  aptitudeScore: number | null;
  interviewScore: number | null;
  codingScore: number;
  codingPassed: number;
  codingTotal: number;
  overallScore: number;
}

export default function CodingRound() {
  const params = useParams();
  const router = useRouter();

  const [warnings, setWarnings] = useState(0);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [challenge, setChallenge] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [finalResult, setFinalResult] = useState<FinalResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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
      const result = await evaluateSolution(language, code, hiddenTestCases, "solve", challenge);

      // Save code for potential future use
      sessionStorage.setItem("coding_result", JSON.stringify(result));
      sessionStorage.setItem("candidate_code", code);

      // Read aptitude & interview scores from sessionStorage
      const aptitudeRaw = sessionStorage.getItem("aptitude_result");
      const interviewRaw = sessionStorage.getItem("interview_transcript");

      const aptitudeScore = aptitudeRaw ? JSON.parse(aptitudeRaw)?.percentage ?? null : null;
      // Interview score will be computed via backend — use stored transcript
      const interviewScore = sessionStorage.getItem("interview_score")
        ? Number(sessionStorage.getItem("interview_score"))
        : null;

      const codingScore = result.score;
      
      // Calculate overall: weighted average (Aptitude 25%, Interview 45%, Coding 30%)
      const aptW = aptitudeScore !== null ? aptitudeScore * 0.25 : 0;
      const intW = interviewScore !== null ? interviewScore * 0.45 : 0;
      const codW = codingScore * 0.30;
      const divisor = (aptitudeScore !== null ? 0.25 : 0) + (interviewScore !== null ? 0.45 : 0) + 0.30;
      const overallScore = Math.round((aptW + intW + codW) / divisor);

      setFinalResult({
        aptitudeScore,
        interviewScore,
        codingScore,
        codingPassed: result.passed,
        codingTotal: result.total,
        overallScore,
      });
    } catch (err: any) {
      alert(err.message || "Error evaluating solution");
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleApply = async () => {
    setIsSubmitting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const codingResult = JSON.parse(sessionStorage.getItem("coding_result") || "{}");
      const candidateCode = sessionStorage.getItem("candidate_code") || "";
      const transcript = sessionStorage.getItem("interview_transcript") || "";

      // Submit final application
      const applyRes = await fetch("http://localhost:8000/api/jobs/apply/", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify({
          job: params.jobId,
          coding_score: codingResult.score || 0,
          transcript,
          candidate_code: candidateCode,
        }),
      });

      // Clear session storage
      ["coding_result", "candidate_code", "interview_transcript", "interview_score", "aptitude_result"].forEach(
        (k) => sessionStorage.removeItem(k)
      );

      if (applyRes.ok || (await applyRes.json())?.detail?.includes("already applied")) {
        router.push("/student/jobs?applied=true");
      } else {
        router.push("/student/jobs?applied=true");
      }
    } catch (err) {
      router.push("/student/jobs?applied=true");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Final Score Screen ────────────────────────────────────────────────────
  if (finalResult) {
    const { aptitudeScore, interviewScore, codingScore, codingPassed, codingTotal, overallScore } = finalResult;

    const scoreColor = (s: number | null) => {
      if (s === null) return "text-slate-400";
      if (s >= 80) return "text-emerald-400";
      if (s >= 50) return "text-amber-400";
      return "text-red-400";
    };

    const scoreRing = (s: number | null) => {
      if (s === null) return "stroke-slate-700";
      if (s >= 80) return "stroke-emerald-500";
      if (s >= 50) return "stroke-amber-500";
      return "stroke-red-500";
    };

    const ScoreRing = ({ score, size = 120 }: { score: number | null; size?: number }) => {
      const r = (size / 2) - 10;
      const circ = 2 * Math.PI * r;
      const pct = score ?? 0;
      return (
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size/2} cy={size/2} r={r} className="stroke-white/5" strokeWidth="10" fill="transparent" />
          <circle cx={size/2} cy={size/2} r={r} className={`${scoreRing(score)} transition-all duration-1000`} strokeWidth="10" fill="transparent"
            strokeDasharray={circ} strokeDashoffset={circ - (circ * pct) / 100} strokeLinecap="round" />
        </svg>
      );
    };

    return (
      <div className="fixed inset-0 bg-slate-950 flex items-center justify-center z-[100] p-6 overflow-auto">
        <div className="max-w-3xl w-full animate-in fade-in slide-in-from-bottom-8 duration-700 space-y-6">

          {/* Header */}
          <div className="text-center space-y-2">
            <div className="w-16 h-16 bg-indigo-600/20 rounded-2xl flex items-center justify-center mx-auto border border-indigo-500/30">
              <Trophy className="w-8 h-8 text-indigo-400" />
            </div>
            <h1 className="text-3xl font-black text-white tracking-tight">Assessment Complete!</h1>
            <p className="text-slate-400 text-sm">Here's your performance breakdown across all three rounds.</p>
          </div>

          {/* Overall Score */}
          <div className="bg-gradient-to-br from-indigo-600/20 to-purple-600/10 border border-indigo-500/30 rounded-[2rem] p-8 flex flex-col items-center gap-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-indigo-400">Overall Score</p>
            <div className="relative">
              <ScoreRing score={overallScore} size={160} />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-5xl font-black ${scoreColor(overallScore)}`}>{overallScore}</span>
                <span className="text-xs text-slate-500 font-bold uppercase tracking-widest">/ 100</span>
              </div>
            </div>
            <span className={`px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest border ${
              overallScore >= 70 ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' :
              overallScore >= 50 ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' :
              'bg-red-500/10 border-red-500/30 text-red-400'
            }`}>
              {overallScore >= 70 ? '✓ Strong Candidate' : overallScore >= 50 ? '~ Average Candidate' : '✗ Needs Improvement'}
            </span>
          </div>

          {/* Round Breakdown */}
          <div className="grid grid-cols-3 gap-4">
            {/* Aptitude */}
            <div className="bg-slate-900 border border-white/10 rounded-[1.5rem] p-6 flex flex-col items-center gap-3">
              <div className="w-10 h-10 bg-purple-600/20 rounded-xl flex items-center justify-center">
                <Brain className="w-5 h-5 text-purple-400" />
              </div>
              <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Round 1</p>
              <p className="text-xs font-bold text-white">Aptitude</p>
              <div className="relative">
                <ScoreRing score={aptitudeScore} size={90} />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className={`text-2xl font-black ${scoreColor(aptitudeScore)}`}>
                    {aptitudeScore !== null ? Math.round(aptitudeScore) : "–"}
                  </span>
                </div>
              </div>
              <p className="text-[10px] text-slate-500">
                {aptitudeScore !== null ? `${Math.round(aptitudeScore)}%` : "Not recorded"}
              </p>
            </div>

            {/* AI Interview */}
            <div className="bg-slate-900 border border-white/10 rounded-[1.5rem] p-6 flex flex-col items-center gap-3">
              <div className="w-10 h-10 bg-indigo-600/20 rounded-xl flex items-center justify-center">
                <Mic className="w-5 h-5 text-indigo-400" />
              </div>
              <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Round 2</p>
              <p className="text-xs font-bold text-white">AI Interview</p>
              <div className="relative">
                <ScoreRing score={interviewScore} size={90} />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className={`text-2xl font-black ${scoreColor(interviewScore)}`}>
                    {interviewScore !== null ? interviewScore : "–"}
                  </span>
                </div>
              </div>
              <p className="text-[10px] text-slate-500">
                {interviewScore !== null ? `${interviewScore}/100` : "Not recorded"}
              </p>
            </div>

            {/* Coding */}
            <div className="bg-slate-900 border border-white/10 rounded-[1.5rem] p-6 flex flex-col items-center gap-3">
              <div className="w-10 h-10 bg-emerald-600/20 rounded-xl flex items-center justify-center">
                <Code2 className="w-5 h-5 text-emerald-400" />
              </div>
              <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">Round 3</p>
              <p className="text-xs font-bold text-white">Coding</p>
              <div className="relative">
                <ScoreRing score={codingScore} size={90} />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className={`text-2xl font-black ${scoreColor(codingScore)}`}>{codingScore}</span>
                </div>
              </div>
              <p className="text-[10px] text-slate-500">
                {codingPassed}/{codingTotal} test cases passed
              </p>
            </div>
          </div>

          {/* CTA */}
          <div className="flex gap-4">
            <button
              onClick={handleApply}
              disabled={isSubmitting}
              className="flex-1 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black flex items-center justify-center gap-3 transition-all shadow-xl shadow-indigo-900/30 disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
              {isSubmitting ? "Submitting Application..." : "Submit & Apply for This Job"}
            </button>
            <button
              onClick={() => router.push("/student/jobs")}
              className="px-6 py-4 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white rounded-2xl font-bold transition-all border border-white/10"
            >
              Skip
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── Coding Editor Screen ──────────────────────────────────────────────────
  return (
    <SidebarLayout>
      <div className="h-[90vh] flex gap-4 p-4 font-sans bg-slate-950">

        {/* Left Panel: Problem Statement */}
        <div className="w-1/3 min-w-[350px] flex flex-col h-full gap-4">

          {/* Active Proctoring Indicator */}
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
              <div className="h-full flex items-center justify-center text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading problem...
              </div>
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
          {isEvaluating && (
            <div className="absolute inset-0 z-40 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center gap-4 rounded-2xl">
              <Loader2 className="w-10 h-10 text-indigo-400 animate-spin" />
              <p className="text-white font-bold text-sm">Running test cases...</p>
              <p className="text-slate-400 text-xs">Evaluating your solution against hidden tests</p>
            </div>
          )}
          <LiveCodingEditor onComplete={handleSolutionComplete} initialCode={challenge?.starterCode} challenge={challenge} />
        </div>
      </div>
    </SidebarLayout>
  );
}
