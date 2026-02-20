import SidebarLayout from "@/components/SidebarLayout";
import { Briefcase } from "lucide-react";

export default function JobsPortal() {
    return (
        <SidebarLayout>
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center min-h-[80vh]">
                <div className="w-20 h-20 bg-indigo-100 rounded-3xl flex items-center justify-center mb-8 shadow-sm border border-indigo-200">
                    <Briefcase className="w-10 h-10 text-indigo-600" />
                </div>
                <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900 mb-4 tracking-tight">
                    Job <span className="text-indigo-600">Listings</span>
                </h1>
                <p className="text-lg text-slate-500 max-w-lg mb-8 font-medium mx-auto">
                    Our curated marketplace of premium job opportunities tailored to your skill gap analysis.
                </p>
                <div className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-slate-200 bg-white text-slate-700 text-sm font-bold tracking-widest uppercase shadow-sm mx-auto">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                    Coming Soon
                </div>
            </div>
        </SidebarLayout>
    );
}
