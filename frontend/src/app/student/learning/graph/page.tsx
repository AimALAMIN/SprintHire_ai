"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import dynamic from 'next/dynamic';
import { supabase } from "@/lib/supabase";
import SidebarLayout from "@/components/SidebarLayout";
import { 
    Search, 
    Maximize2, 
    RefreshCcw, 
    Share2, 
    Info, 
    Network,
    ChevronLeft
} from "lucide-react";
import Link from "next/link";

// Dynamically import the graph component to avoid SSR issues with 2D canvas
const ForceGraph2D = dynamic(() => import('react-force-graph-2d'), { ssr: false });

export default function SkillGraphExplorer() {
    const [graphData, setGraphData] = useState({ nodes: [], links: [] });
    const [loading, setLoading] = useState(true);
    const [rootSkill, setRootSkill] = useState("Full Stack Development");
    const [searchQuery, setSearchQuery] = useState("");
    const fgRef = useRef<any>(null);

    const fetchGraph = async (skill: string) => {
        setLoading(true);
        const { data: { session } } = await supabase.auth.getSession();
        try {
            const res = await fetch("http://localhost:8000/api/learning/skill-graph/", {
                method: "POST",
                headers: { 
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${session?.access_token}` 
                },
                body: JSON.stringify({ root_skill: skill })
            });
            if (res.ok) {
                setGraphData(await res.json());
            }
        } catch (err) {
            console.error("Error fetching graph:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchGraph(rootSkill);
    }, []);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            setRootSkill(searchQuery.trim());
            fetchGraph(searchQuery.trim());
        }
    };

    const handleNodeClick = (node: any) => {
        // Center on node
        if (fgRef.current) {
            (fgRef.current as any).centerAt(node.x, node.y, 1000);
            (fgRef.current as any).zoom(2, 1000);
        }
    };

    const handleNodeDoubleClick = (node: any) => {
        setRootSkill(node.id);
        fetchGraph(node.id);
    };

    return (
        <SidebarLayout>
            <div className="h-[calc(100vh-80px)] flex flex-col font-sans bg-slate-950 text-white overflow-hidden">
                
                {/* Graph Overlay UI */}
                <div className="absolute inset-x-0 top-20 p-6 flex justify-between items-start pointer-events-none z-10">
                    <div className="flex flex-col gap-4 pointer-events-auto">
                        <Link href="/student/learning" className="inline-flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-bold bg-slate-900/50 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10">
                            <ChevronLeft className="w-4 h-4" /> Back to Dashboard
                        </Link>
                        
                        <div className="bg-slate-900/80 backdrop-blur-xl border border-white/10 p-6 rounded-[2rem] shadow-2xl w-80">
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                                    <Network className="w-6 h-6 text-white" />
                                </div>
                                <div>
                                    <h2 className="font-black text-lg tracking-tight">Graph Intelligence</h2>
                                    <p className="text-[10px] uppercase font-black tracking-widest text-indigo-400">Phase 5: Neo4j Ontology</p>
                                </div>
                            </div>
                            
                            <form onSubmit={handleSearch} className="relative mb-6">
                                <input 
                                    type="text" 
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    placeholder="Search skill (e.g. React)..."
                                    className="w-full bg-slate-800 border border-white/5 rounded-xl py-3 pl-10 pr-4 text-xs font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all placeholder:text-slate-500"
                                />
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                            </form>

                            <div className="space-y-4">
                                <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                                    <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-1">Focus</p>
                                    <p className="text-sm font-bold text-slate-200">{rootSkill}</p>
                                </div>
                                <div className="text-[10px] text-slate-400 leading-relaxed font-medium">
                                    <Info className="w-3 h-3 inline mr-1 mb-0.5 text-indigo-400" />
                                    Double-click a node to expand the graph around it. Use your mouse to zoom and pan.
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col gap-2 pointer-events-auto">
                        <button onClick={() => fetchGraph(rootSkill)} className="p-3 bg-slate-900/80 backdrop-blur-md rounded-xl border border-white/10 hover:bg-slate-800 transition-all text-slate-400 hover:text-white shadow-xl">
                            <RefreshCcw className="w-5 h-5" />
                        </button>
                        <button className="p-3 bg-slate-900/80 backdrop-blur-md rounded-xl border border-white/10 hover:bg-slate-800 transition-all text-slate-400 hover:text-white shadow-xl">
                            <Maximize2 className="w-5 h-5" />
                        </button>
                        <button className="p-3 bg-slate-900/80 backdrop-blur-md rounded-xl border border-white/10 hover:bg-slate-800 transition-all text-slate-400 hover:text-white shadow-xl">
                            <Share2 className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Legend Overlay */}
                <div className="absolute bottom-10 left-1/2 -translate-x-1/2 bg-slate-900/50 backdrop-blur-md border border-white/10 px-6 py-3 rounded-full flex items-center gap-6 z-10 pointer-events-none text-[10px] font-black uppercase tracking-widest">
                    <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-indigo-500" /> Primary Skill
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Tools & Stacks
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Related Concepts
                    </div>
                </div>

                {/* Graph Canvas */}
                <div className="flex-1 w-full bg-[#030712]">
                    {loading ? (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-4">
                            <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-600 rounded-full animate-spin" />
                            <p className="text-xs font-black uppercase tracking-[0.2em] text-indigo-400 animate-pulse">Mapping Ontology...</p>
                        </div>
                    ) : (
                        <ForceGraph2D
                            ref={fgRef}
                            graphData={graphData}
                            nodeLabel={(node: any) => node.label || node.id}
                            nodeAutoColorBy="group"
                            nodeCanvasObject={(node: any, ctx, globalScale) => {
                                const label = node.label || node.id;
                                const fontSize = 12/globalScale;
                                ctx.font = `${fontSize}px Inter, sans-serif`;
                                const textWidth = ctx.measureText(label).width;
                                const bckgDimensions = [textWidth, fontSize].map(n => n + fontSize * 0.2); // some padding

                                // Node Circle
                                ctx.beginPath();
                                ctx.arc(node.x, node.y, 5, 0, 2 * Math.PI, false);
                                ctx.fillStyle = node.id === rootSkill ? '#6366f1' : (node.color || '#374151');
                                ctx.fill();

                                // Stroke for focus
                                if (node.id === rootSkill) {
                                    ctx.strokeStyle = '#818cf8';
                                    ctx.lineWidth = 2/globalScale;
                                    ctx.stroke();
                                }

                                // Text
                                ctx.textAlign = 'center';
                                ctx.textBaseline = 'middle';
                                ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
                                ctx.fillText(label, node.x, node.y + 10);
                            }}
                            linkLabel={(link: any) => link.label}
                            linkDirectionalParticles={2}
                            linkDirectionalParticleSpeed={d => 0.005}
                            linkDirectionalParticleWidth={1.5}
                            linkColor={() => 'rgba(255, 255, 255, 0.08)'}
                            onNodeClick={(node: any) => {
                                handleNodeClick(node);
                                handleNodeDoubleClick(node);
                            }}
                            backgroundColor="#020617"
                            cooldownTicks={100}
                        />
                    )}
                </div>
            </div>
        </SidebarLayout>
    );
}
