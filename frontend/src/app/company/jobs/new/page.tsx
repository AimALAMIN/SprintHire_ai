"use client";

import CompanySidebarLayout from "@/components/CompanySidebarLayout";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { apiUrl } from "@/lib/api";

export default function NewJobPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    location: "",
    required_skills: "",
    application_link: "",
    company_name: "",
    contact_name: "",
    contact_email: ""
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) throw new Error("Not authenticated");

      const skillsArray = formData.required_skills
        .split(",")
        .map(s => s.trim())
        .filter(s => s.length > 0);

      const payload = {
        title: formData.title,
        description: formData.description,
        location: formData.location,
        required_skills: skillsArray,
        application_link: formData.application_link,
        contact_name: formData.contact_name,
        contact_email: formData.contact_email,
        is_active: true
      };

      const res = await fetch(apiUrl("/api/jobs/company/jobs/"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });


      if (res.ok) {
        router.push("/company/dashboard");
      } else {
        const data = await res.json();
        setError(data.error || "Failed to create job");
      }
    } catch (err: any) {
      setError(err.message || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <CompanySidebarLayout>
      <div className="p-8 max-w-4xl mx-auto min-h-screen">
        <Link href="/company/dashboard" className="inline-flex items-center gap-2 text-slate-500 hover:text-indigo-600 mb-6 font-medium transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Link>

        <div className="mb-12">
          <h1 className="text-4xl font-black text-slate-900 mb-4 tracking-tight">Post a job to the SprintHire Community</h1>
          <p className="text-xl text-slate-600 font-medium">Hire top-tier talent through SprintHire’s exclusive job board.</p>
        </div>

        <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-6 mb-8 text-indigo-900 text-sm leading-relaxed">
          Submit here for a job posting request. After filling out the form, our team will reach out with a confirmation to have your job posted on the list and featured on SprintHire's website.
        </div>

        <form onSubmit={handleSubmit} className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-8">
          {error && <div className="p-4 bg-red-50 text-red-600 rounded-xl font-medium text-sm border border-red-100">{error}</div>}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="md:col-span-2">
              <label className="block text-sm font-bold text-slate-700 mb-2">Job Title *</label>
              <input
                type="text"
                name="title"
                required
                value={formData.title}
                onChange={handleChange}
                placeholder="e.g. Senior React Developer"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-slate-900 focus:ring-2 focus:ring-indigo-500 transition-shadow outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Company Name *</label>
              <input
                type="text"
                name="company_name"
                required
                value={formData.company_name}
                onChange={handleChange}
                placeholder="Your company name"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-slate-900 focus:ring-2 focus:ring-indigo-500 transition-shadow outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Location *</label>
              <input
                type="text"
                name="location"
                required
                value={formData.location}
                onChange={handleChange}
                placeholder="e.g. Remote, San Francisco"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-slate-900 focus:ring-2 focus:ring-indigo-500 transition-shadow outline-none"
              />
            </div>

            {/* <div className="md:col-span-2">
                <label className="block text-sm font-bold text-slate-700 mb-2">Link to job application *</label>
                <input 
                type="url" 
                name="application_link"
                required
                value={formData.application_link}
                onChange={handleChange}
                placeholder="https://company.com/careers/job-123"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-slate-900 focus:ring-2 focus:ring-indigo-500 transition-shadow outline-none"
                />
            </div> */}

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Hiring Manager / Recruiter Full Name *</label>
              <input
                type="text"
                name="contact_name"
                required
                value={formData.contact_name}
                onChange={handleChange}
                placeholder="John Doe"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-slate-900 focus:ring-2 focus:ring-indigo-500 transition-shadow outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Hiring Manager / Recruiter Email *</label>
              <input
                type="email"
                name="contact_email"
                required
                value={formData.contact_email}
                onChange={handleChange}
                placeholder="john@company.com"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-slate-900 focus:ring-2 focus:ring-indigo-500 transition-shadow outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-bold text-slate-700 mb-2">Required Skills (Comma separated) *</label>
              <input
                type="text"
                name="required_skills"
                required
                value={formData.required_skills}
                onChange={handleChange}
                placeholder="React, Node.js, Python"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-slate-900 focus:ring-2 focus:ring-indigo-500 transition-shadow outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-bold text-slate-700 mb-2">Job Description *</label>
              <textarea
                name="description"
                required
                rows={6}
                value={formData.description}
                onChange={handleChange}
                placeholder="Describe the role..."
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-slate-900 focus:ring-2 focus:ring-indigo-500 transition-shadow outline-none resize-y"
              />
            </div>
          </div>

          <div className="pt-8 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-10 py-4 rounded-2xl font-bold text-lg transition-all shadow-lg shadow-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save className="w-5 h-5" />
              )}
              {loading ? "Submitting Request..." : "Submit Job Request"}
            </button>
          </div>
        </form>
      </div>
    </CompanySidebarLayout>
  );
}
