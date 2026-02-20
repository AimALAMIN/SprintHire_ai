import SidebarLayout from "@/components/SidebarLayout";
import { GraduationCap } from "lucide-react";

export default function InternshipsPortal() {
    return (
        <SidebarLayout>
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center min-h-[80vh]">
                <div className="w-20 h-20 bg-purple-100 rounded-3xl flex items-center justify-center mb-8 shadow-sm border border-purple-200">
                    <GraduationCap className="w-10 h-10 text-purple-600" />
                </div>
                <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900 mb-4 tracking-tight">
                    Explore <span className="text-purple-600">Internships</span>
                </h1>
                <p className="text-lg text-slate-500 max-w-lg mb-8 font-medium mx-auto">
                    Kickstart your career with top-tier internship programs matched to your autonomous interview metrics.
                </p>
                <div className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-slate-200 bg-white text-slate-700 text-sm font-bold tracking-widest uppercase shadow-sm mx-auto">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                    Coming Soon
                </div>
            </div>
        </SidebarLayout>
    );
}
