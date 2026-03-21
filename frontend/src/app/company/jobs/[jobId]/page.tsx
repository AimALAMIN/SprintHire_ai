"use client";

import CompanySidebarLayout from "@/components/CompanySidebarLayout";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, Users, Filter, CheckCircle, XCircle } from "lucide-react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function JobApplicantsPage() {
  const params = useParams();
  const jobId = params.jobId;
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [minScore, setMinScore] = useState(0);
  const [jobDetails, setJobDetails] = useState<any>(null);

  useEffect(() => {
    async function fetchJobAndApplicants(scoreFilter: number) {
      setLoading(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token) return;

        // Fetch Job Details
        if (!jobDetails) {
          const jobRes = await fetch(`http://localhost:8000/api/company/jobs/${jobId}/`, {
            headers: { "Authorization": `Bearer ${token}` }
          });
          if (jobRes.ok) setJobDetails(await jobRes.json());
        }

        // Fetch Applicants with score filter
        const appRes = await fetch(`http://localhost:8000/api/company/jobs/${jobId}/applicants/?min_score=${scoreFilter}`, {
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
                  <div className="flex flex-col items-end">
                    <div className={`px-4 py-2 rounded-xl font-black text-xl border shadow-sm ${
                        app.interview_score >= 80 ? 'bg-green-50 text-green-700 border-green-200' : 
                        app.interview_score >= 50 ? 'bg-amber-50 text-amber-700 border-amber-200' : 
                        'bg-red-50 text-red-700 border-red-200'
                      }`}>
                      {app.interview_score}%
                    </div>
                    <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 mt-1.5">AI Interview Match</span>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Resume Skill Match</h4>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {app.resume_skills.map((skill: string, i: number) => (
                      <span key={i} className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-md text-sm font-medium">
                        {skill}
                      </span>
                    ))}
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
              </div>
            ))}
          </div>
        )}
      </div>
    </CompanySidebarLayout>
  );
}
