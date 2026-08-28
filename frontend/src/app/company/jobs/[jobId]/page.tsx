"use client";

import CompanySidebarLayout from "@/components/CompanySidebarLayout";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, Users, Filter, CheckCircle, XCircle } from "lucide-react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { apiUrl } from "@/lib/api";

export default function JobApplicantsPage() {
  const params = useParams();
  const jobId = params.jobId;
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [minScore, setMinScore] = useState(0);
  const [jobDetails, setJobDetails] = useState<any>(null);
  const [selectedApp, setSelectedApp] = useState<any>(null);

  useEffect(() => {
    async function fetchJobAndApplicants(scoreFilter: number) {
      setLoading(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token) return;

        // Fetch Job Details
        if (!jobDetails) {
          const jobRes = await fetch(apiUrl(`/api/jobs/company/jobs/${jobId}/`), {
            headers: { "Authorization": `Bearer ${token}` }
          });
          if (jobRes.ok) setJobDetails(await jobRes.json());
        }

        // Fetch Applicants with score filter
        const appRes = await fetch(apiUrl(`/api/jobs/company/jobs/${jobId}/applicants/?min_score=${scoreFilter}`), {
          headers: { "Authorization": `Bearer ${token}` }
        });
        if (appRes.ok) {
          setApplicants(await appRes.json());
        }
      } catch (err) {
        console.error("Error fetching applicants", err);
      } finally {
        setLoading(false);
      }
    }
    fetchJobAndApplicants(minScore);
  }, [jobId, minScore]);


  return (
    <CompanySidebarLayout>
      <div className="p-8 max-w-6xl mx-auto min-h-screen">
        <Link href="/company/dashboard" className="inline-flex items-center gap-2 text-slate-500 hover:text-indigo-600 mb-6 font-medium transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Link>
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 border-b border-slate-200 pb-6 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
              {jobDetails ? jobDetails.title : "Loading..."}
            </h1>
            <p className="text-slate-500 mt-2 flex items-center gap-2">
              <Users className="w-5 h-5" /> 
              {applicants.length} {applicants.length === 1 ? 'Applicant' : 'Applicants'} matching criteria
            </p>
          </div>
          
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-2 min-w-[280px]">
            <div className="flex justify-between items-center w-full">
              <label className="text-sm font-bold flex items-center gap-2 text-slate-700">
                <Filter className="w-4 h-4 text-indigo-500"/> Min Interview Score
              </label>
              <span className="font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">{minScore}%</span>
            </div>
            <input 
              type="range" 
              min="0" max="100" 
              value={minScore} 
              onChange={(e) => setMinScore(parseInt(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </div>
        </div>

        {loading && applicants.length === 0 ? (
          <div className="animate-pulse space-y-4">
            {[1, 2, 3].map(i => <div key={i} className="h-32 bg-slate-100 rounded-2xl"></div>)}
          </div>
        ) : applicants.length === 0 ? (
          <div className="text-center py-16 bg-slate-50 rounded-2xl border border-slate-200 border-dashed">
            <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-lg font-medium text-slate-900">No applicants found</h3>
            <p className="text-slate-500 text-sm mt-1">
              {minScore > 0 ? "Try lowering the minimum interview score filter." : "This job hasn't received any applications yet."}
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {applicants.map((app: any) => (
              <div key={app.id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:border-indigo-300 transition-colors">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">{app.student_name}</h3>
                    <p className="text-sm text-slate-500 mt-1">Applied: {new Date(app.created_at).toLocaleDateString()}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex gap-2">
                      <div className={`px-3 py-1.5 rounded-lg font-bold text-sm border shadow-sm flex flex-col items-center ${
                          app.interview_score >= 80 ? 'bg-green-50 text-green-700 border-green-200' : 
                          app.interview_score >= 50 ? 'bg-amber-50 text-amber-700 border-amber-200' : 
                          'bg-red-50 text-red-700 border-red-200'
                        }`}>
                        <span className="text-lg leading-tight">{app.interview_score}%</span>
                        <span className="text-[8px] uppercase tracking-wider text-slate-400">Voice AI</span>
                      </div>
                      <div className={`px-3 py-1.5 rounded-lg font-bold text-sm border shadow-sm flex flex-col items-center ${
                          (app.coding_score || 0) >= 80 ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 
                          (app.coding_score || 0) >= 50 ? 'bg-blue-50 text-blue-700 border-blue-200' : 
                          'bg-slate-50 text-slate-700 border-slate-200'
                        }`}>
                        <span className="text-lg leading-tight">{app.coding_score || 0}%</span>
                        <span className="text-[8px] uppercase tracking-wider text-slate-400">Coding</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-end">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Resume Skill Match</h4>
                    <div className="flex flex-wrap gap-2 mb-4">
                      {app.resume_skills?.map((skill: string, i: number) => (
                        <span key={i} className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-md text-sm font-medium">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button 
                    onClick={() => setSelectedApp(app)}
                    className="px-4 py-2 border border-indigo-200 text-indigo-700 bg-indigo-50 hover:bg-indigo-100 hover:border-indigo-300 font-semibold rounded-xl text-sm transition-colors mb-4 whitespace-nowrap"
                  >
                    View Full Report
                  </button>
                </div>

                  {app.interview_feedback?.recommendation && (
                    <div className="bg-slate-50 p-4 rounded-xl text-sm text-slate-700 border border-slate-200">
                      <p className="font-bold flex items-center gap-2 mb-1">
                        {app.interview_feedback.recommendation.toLowerCase().includes("not") ? 
                          <XCircle className="w-4 h-4 text-red-500"/> : 
                          <CheckCircle className="w-4 h-4 text-green-500"/>
                        }
                        AI Recommendation
                      </p>
                      <p className="text-slate-600">{app.interview_feedback.feedback}</p>
                    </div>
                  )}
                </div>
            ))}
          </div>
        )}

        {/* Detailed Report Modal */}
        {selectedApp && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 md:p-8 overflow-y-auto">
            <div className="bg-white rounded-3xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
              
              {/* Header */}
              <div className="px-8 py-5 flex justify-between items-center border-b border-slate-100 bg-slate-50">
                <div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight">{selectedApp.student_name}</h2>
                  <p className="text-sm font-medium text-slate-500">Comprehensive Candidate Report</p>
                </div>
                <button 
                  onClick={() => setSelectedApp(null)}
                  className="p-2 bg-white text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition border border-slate-200 shadow-sm"
                >
                  <XCircle className="w-6 h-6" />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-8 flex flex-col gap-8 bg-white">
                
                {/* AI Feedback Box */}
                {selectedApp.interview_feedback && (
                  <div className="p-5 bg-indigo-50/50 border border-indigo-100 rounded-2xl">
                    <h3 className="text-sm font-bold uppercase tracking-widest text-indigo-500 mb-3 flex items-center gap-2">
                       <CheckCircle className="w-4 h-4"/> AI Evaluation Overview
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                      {['overall_interview_score', 'communication_score', 'coding_logic_score', 'confidence_score'].map(k => (
                         selectedApp.interview_feedback[k] !== undefined && (
                           <div key={k} className="bg-white p-3 rounded-xl border border-indigo-100 text-center shadow-sm">
                             <div className="text-2xl font-black text-slate-800">{selectedApp.interview_feedback[k]}</div>
                             <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                                {k.replace(/_/g, ' ')}
                             </div>
                           </div>
                         )
                      ))}
                    </div>
                    <p className="text-slate-700 text-sm leading-relaxed bg-white p-4 rounded-xl border border-indigo-100">
                      <strong>Feedback:</strong> {selectedApp.interview_feedback.feedback || selectedApp.interview_feedback.recommendation}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* Coding Pane */}
                  <div className="flex flex-col">
                    <h3 className="text-[11px] font-black uppercase tracking-widest text-slate-400 mb-3 pl-1">Submitted Code</h3>
                    <div className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-inner">
                      <div className="bg-slate-950 px-4 py-2 border-b border-slate-800 flex justify-between items-center">
                        <span className="text-xs font-mono text-slate-400">candidate_solution.py</span>
                        <div className="flex gap-1.5">
                          <div className="w-2.5 h-2.5 rounded-full bg-red-500/20 border border-red-500/50"></div>
                          <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/20 border border-yellow-500/50"></div>
                          <div className="w-2.5 h-2.5 rounded-full bg-green-500/20 border border-green-500/50"></div>
                        </div>
                      </div>
                      <div className="p-4 overflow-x-auto">
                        <pre className="text-sm font-mono text-emerald-400 whitespace-pre">
                          {selectedApp.candidate_code || "No code submitted."}
                        </pre>
                      </div>
                    </div>
                  </div>

                  {/* Transcript Pane */}
                  <div className="flex flex-col">
                    <h3 className="text-[11px] font-black uppercase tracking-widest text-slate-400 mb-3 pl-1">Voice Transcript</h3>
                    <div className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl p-5 overflow-y-auto max-h-[500px]">
                      {selectedApp.transcript ? (
                        <div className="space-y-4">
                          {selectedApp.transcript.split("\n").filter((l: string) => l.trim().length > 0).map((line: string, idx: number) => {
                            const isAI = line.toLowerCase().startsWith("[ai recruiter]");
                            const cleanLine = line.replace(/\[.*?\]\s*/, "");
                            return (
                              <div key={idx} className={`p-3 rounded-xl text-sm ${isAI ? 'bg-indigo-50 border border-indigo-100 text-indigo-900 mr-8' : 'bg-white border border-slate-200 text-slate-700 ml-8'}`}>
                                <strong className={`block text-[10px] uppercase tracking-wider mb-1 ${isAI ? 'text-indigo-400' : 'text-slate-400'}`}>
                                  {isAI ? 'AI Recruiter' : 'Candidate'}
                                </strong>
                                {cleanLine}
                              </div>
                            )
                          })}
                        </div>
                      ) : (
                         <div className="text-sm text-slate-500 italic p-4 text-center">No transcript recorded for this session.</div>
                      )}
                    </div>
                  </div>
                </div>

              </div>
            </div>
          </div>
        )}

      </div>
    </CompanySidebarLayout>
  );
}
