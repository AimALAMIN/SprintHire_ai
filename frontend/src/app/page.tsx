"use client";

import Link from "next/link";
import { ArrowRight, Bot, Target, FileSearch } from "lucide-react";
import Navbar from "@/components/Navbar";

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 overflow-hidden relative">
      <Navbar />
      <main className="relative z-10 max-w-7xl mx-auto px-6 py-24 sm:py-32 lg:px-8">
        <div className="text-center max-w-4xl mx-auto">
          {/* Badge
          <div className="mb-8 inline-flex items-center gap-2 px-4 py-2 rounded-full border border-blue-200 bg-blue-50 text-blue-700 text-sm font-semibold tracking-wide shadow-sm">
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse"></span>
            v1.0 Demo Now Live
          </div> */}

          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-8 text-slate-900">
            The AI-Powered <br className="hidden md:block" />
            <span className="text-blue-600">
              Adaptive Interview Platform
            </span>
          </h1>

          <p className="text-lg md:text-xl text-slate-600 mb-12 max-w-2xl mx-auto leading-relaxed">
            SprintHire parses your resume, compares it with real job descriptions, and conducts state-driven, dynamic AI voice interviews to find your skill gaps.
          </p>

          <Link
            href="/login"
            className="inline-flex items-center gap-3 px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-lg transition-all shadow-md hover:shadow-lg group"
          >
            Get Started
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        {/* Features grid */}
        <div className="mt-32 grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center mb-6">
              <FileSearch className="w-6 h-6 text-blue-600" />
            </div>
            <h3 className="text-xl font-bold mb-3 text-slate-900">Intelligent Parsing</h3>
            <p className="text-slate-600 leading-relaxed">Extracts exact skills from your PDF resume and compares them directly against JD requirements using Gemini 2.5.</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center mb-6">
              <Bot className="w-6 h-6 text-indigo-600" />
            </div>
            <h3 className="text-xl font-bold mb-3 text-slate-900">Interactive AI</h3>
            <p className="text-slate-600 leading-relaxed">The AI interview engine dynamically scales difficulty up or down based on your real-time response evaluations.</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-12 h-12 bg-purple-50 rounded-xl flex items-center justify-center mb-6">
              <Target className="w-6 h-6 text-purple-600" />
            </div>
            <h3 className="text-xl font-bold mb-3 text-slate-900">Actionable Gaps</h3>
            <p className="text-slate-600 leading-relaxed">Outputs a highly structured gap analysis and recommends specific learning resources from our relational database.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
