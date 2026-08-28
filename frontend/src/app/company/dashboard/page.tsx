"use client";

import CompanySidebarLayout from "@/components/CompanySidebarLayout";
import { Plus, Briefcase, Users, Activity } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { apiUrl } from "@/lib/api";

export default function CompanyDashboard() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchJobs() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token) return;

        const res = await fetch(apiUrl("/api/jobs/company/jobs/"), {
          headers: {
            "Authorization": `Bearer ${token}`
          }
        });

        if (res.ok) {
          const data = await res.json();
          setJobs(data);
        }
      } catch (err) {
        console.error("Failed to fetch jobs", err);
      } finally {
        setLoading(false);
      }
    }
    fetchJobs();
  }, []);

  return (
    <CompanySidebarLayout>
      <div className="p-8 max-w-6xl mx-auto min-h-screen">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Recruiter Dashboard</h1>
            <p className="text-slate-500 mt-1">Manage your job postings and find top talent</p>
          </div>
          <Link href="/company/jobs/new">
            <button className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors shadow-sm">
              <Plus className="w-5 h-5" />
              Post New Job
            </button>
          </Link>
        </div>

        {/* Hero Section */}
        <div className="bg-white border border-slate-200 rounded-3xl p-8 sm:p-12 mb-8 text-center shadow-sm">
            <h2 className="text-4xl sm:text-5xl font-black text-slate-900 mb-4 tracking-tight">
                Post a job to the <span className="text-indigo-600">SprintHire Community</span>
            </h2>
            <p className="text-slate-500 text-lg mb-8 font-medium">
                Get access to top talent from our community of tech candidates.
            </p>
            <Link href="/company/jobs/new">
                <button className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-4 rounded-2xl font-bold text-lg transition-all shadow-lg hover:shadow-indigo-200 flex items-center gap-2 mx-auto mb-16">
                    Post a Job <Plus className="w-5 h-5" />
                </button>
            </Link>

            <div className="max-w-4xl mx-auto">
                <h3 className="text-2xl font-bold text-slate-900 mb-12">How does it work?</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
                    <div className="flex flex-col items-center">
                        <div className="w-10 h-10 rounded-full border-2 border-slate-900 flex items-center justify-center font-bold text-slate-900 mb-6">1</div>
                        <h4 className="text-xl font-bold text-slate-900 mb-2">Submit form</h4>
                        <p className="text-slate-500 text-sm leading-relaxed">Fill out our job posting form with details about the role.</p>
                    </div>
                    <div className="flex flex-col items-center">
                        <div className="w-10 h-10 rounded-full border-2 border-slate-900 flex items-center justify-center font-bold text-slate-900 mb-6">2</div>
                        <h4 className="text-xl font-bold text-slate-900 mb-2">Get approved</h4>
                        <p className="text-slate-500 text-sm leading-relaxed">Our team will review your submission and reach out once it's approved.</p>
                    </div>
                    <div className="flex flex-col items-center">
                        <div className="w-10 h-10 rounded-full border-2 border-slate-900 flex items-center justify-center font-bold text-slate-900 mb-6">3</div>
                        <h4 className="text-xl font-bold text-slate-900 mb-2">Go live</h4>
                        <p className="text-slate-500 text-sm leading-relaxed">Attract top applications from our talent community right away.</p>
                    </div>
                </div>
            </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
              <Briefcase className="w-6 h-6" />
            </div>
            <div>
              <p className="text-slate-500 text-sm font-medium">Active Jobs</p>
              <h3 className="text-2xl font-bold text-slate-900">{jobs.length}</h3>
            </div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-teal-50 flex items-center justify-center text-teal-600">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-slate-500 text-sm font-medium">Total Applicants</p>
              <h3 className="text-2xl font-bold text-slate-900">--</h3>
            </div>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <p className="text-slate-500 text-sm font-medium">Average Score</p>
              <h3 className="text-2xl font-bold text-slate-900">--</h3>
            </div>
          </div>
        </div>

        {/* Jobs List */}
        <h2 className="text-xl font-bold text-slate-900 mb-4">Your Job Postings</h2>
        {loading ? (
          <div className="animate-pulse space-y-4">
            {[1, 2, 3].map(i => <div key={i} className="h-24 bg-slate-100 rounded-2xl"></div>)}
          </div>
        ) : jobs.length === 0 ? (
          <div className="text-center py-12 bg-slate-50 rounded-2xl border border-slate-200 border-dashed">
            <Briefcase className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="text-lg font-medium text-slate-900">No jobs posted yet</h3>
            <p className="text-slate-500 text-sm mt-1">Create your first job listing to start receiving applications.</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {jobs.map((job: any) => (
              <div key={job.id} className="bg-white border border-slate-200 rounded-2xl p-6 flex items-center justify-between hover:border-indigo-300 transition-colors shadow-sm group">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{job.title}</h3>
                  <div className="flex items-center gap-3 mt-2 text-sm text-slate-500">
                    <span className="flex items-center gap-1.5"><Briefcase className="w-4 h-4"/> {job.company_name}</span>
                    <span className="w-1 h-1 rounded-full bg-slate-300"/>
                    <span>{job.location || 'Remote'}</span>
                  </div>
                </div>
                <Link href={`/company/jobs/${job.id}`}>
                  <button className="bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium px-4 py-2 rounded-lg border border-slate-200 transition-colors">
                    View Applicants
                  </button>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </CompanySidebarLayout>
  );
}
