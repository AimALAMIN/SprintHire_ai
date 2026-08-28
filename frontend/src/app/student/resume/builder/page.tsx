"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { apiUrl } from "@/lib/api";
import {
    FileEdit, Plus, Trash2, Download, AlertCircle, CheckCircle2, Loader2,
    User, Briefcase, GraduationCap, Code, Award, FolderOpen, Save
} from "lucide-react";
import SidebarLayout from "@/components/SidebarLayout";

interface Education {
    institution: string;
    degree: string;
    dates: string;
    location: string;
    score: string;
}

interface Experience {
    title: string;
    company: string;
    dates: string;
    location: string;
    bullets: string[];
}

interface Project {
    name: string;
    techStack: string;
    date: string;
    bullets: string[];
}

interface Certification {
    name: string;
    issuer: string;
    date: string;
    description: string;
}

interface SkillCategory {
    category: string;
    skills: string;
}

export default function ResumeBuilderPage() {
    // Personal Info
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [linkedinUrl, setLinkedinUrl] = useState("");
    const [githubUrl, setGithubUrl] = useState("");
    const [portfolioUrl, setPortfolioUrl] = useState("");

    // Professional Summary
    const [summary, setSummary] = useState("");

    // Education
    const [education, setEducation] = useState<Education[]>([
        { institution: "", degree: "", dates: "", location: "", score: "" }
    ]);

    // Experience
    const [experience, setExperience] = useState<Experience[]>([
        { title: "", company: "", dates: "", location: "", bullets: [""] }
    ]);

    // Skills
    const [skills, setSkills] = useState<SkillCategory[]>([
        { category: "", skills: "" }
    ]);

    // Projects
    const [projects, setProjects] = useState<Project[]>([
        { name: "", techStack: "", date: "", bullets: [""] }
    ]);

    // Certifications
    const [certifications, setCertifications] = useState<Certification[]>([]);

    // State
    const [generating, setGenerating] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

    const showToast = (message: string, type: "success" | "error" = "success") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };
    const [error, setError] = useState<string | null>(null);
    const [latexCode, setLatexCode] = useState<string | null>(null);

    // --- Helper functions for dynamic lists ---
    const addEducation = () => setEducation([...education, { institution: "", degree: "", dates: "", location: "", score: "" }]);
    const removeEducation = (i: number) => setEducation(education.filter((_, idx) => idx !== i));
    const updateEducation = (i: number, field: keyof Education, value: string) => {
        const updated = [...education];
        updated[i][field] = value;
        setEducation(updated);
    };

    const addExperience = () => setExperience([...experience, { title: "", company: "", dates: "", location: "", bullets: [""] }]);
    const removeExperience = (i: number) => setExperience(experience.filter((_, idx) => idx !== i));
    const updateExperience = (i: number, field: keyof Experience, value: any) => {
        const updated = [...experience];
        (updated[i] as any)[field] = value;
        setExperience(updated);
    };
    const addExperienceBullet = (i: number) => {
        const updated = [...experience];
        updated[i].bullets.push("");
        setExperience(updated);
    };
    const updateExperienceBullet = (i: number, bi: number, value: string) => {
        const updated = [...experience];
        updated[i].bullets[bi] = value;
        setExperience(updated);
    };
    const removeExperienceBullet = (i: number, bi: number) => {
        const updated = [...experience];
        updated[i].bullets = updated[i].bullets.filter((_, idx) => idx !== bi);
        setExperience(updated);
    };

    const addSkillCategory = () => setSkills([...skills, { category: "", skills: "" }]);
    const removeSkillCategory = (i: number) => setSkills(skills.filter((_, idx) => idx !== i));
    const updateSkill = (i: number, field: keyof SkillCategory, value: string) => {
        const updated = [...skills];
        updated[i][field] = value;
        setSkills(updated);
    };

    const addProject = () => setProjects([...projects, { name: "", techStack: "", date: "", bullets: [""] }]);
    const removeProject = (i: number) => setProjects(projects.filter((_, idx) => idx !== i));
    const updateProject = (i: number, field: keyof Project, value: any) => {
        const updated = [...projects];
        (updated[i] as any)[field] = value;
        setProjects(updated);
    };
    const addProjectBullet = (i: number) => {
        const updated = [...projects];
        updated[i].bullets.push("");
        setProjects(updated);
    };
    const updateProjectBullet = (i: number, bi: number, value: string) => {
        const updated = [...projects];
        updated[i].bullets[bi] = value;
        setProjects(updated);
    };
    const removeProjectBullet = (i: number, bi: number) => {
        const updated = [...projects];
        updated[i].bullets = updated[i].bullets.filter((_, idx) => idx !== bi);
        setProjects(updated);
    };

    const addCertification = () => setCertifications([...certifications, { name: "", issuer: "", date: "", description: "" }]);
    const removeCertification = (i: number) => setCertifications(certifications.filter((_, idx) => idx !== i));
    const updateCertification = (i: number, field: keyof Certification, value: string) => {
        const updated = [...certifications];
        updated[i][field] = value;
        setCertifications(updated);
    };

    const handleCopyLatex = () => {
        if (latexCode) {
            navigator.clipboard.writeText(latexCode);
        }
    };

    const handleDownloadTex = () => {
        if (latexCode) {
            const blob = new Blob([latexCode], { type: "application/x-tex" });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `${fullName.replace(/\s+/g, "_")}_Resume.tex`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            a.remove();
        }
    };

    // --- Generate Resume ---
    const handleGenerate = async () => {
        if (!fullName || !email) {
            setError("Please fill in at least your name and email.");
            return;
        }
        setError(null);
        setLatexCode(null);
        setGenerating(true);

        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;

        if (!token) {
            setError("Authentication error. Please sign in again.");
            setGenerating(false);
            return;
        }

        const formData = {
            fullName, email, phone,
            linkedinUrl, githubUrl, portfolioUrl,
            summary, education, experience,
            skills, projects, certifications
        };

        try {
            const response = await fetch(apiUrl("/api/resume/generate/"), {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(formData),
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.error || `Server returned ${response.status}`);
            }

            const contentType = response.headers.get("content-type") || "";

            if (contentType.includes("application/pdf")) {
                // Direct PDF download
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `${fullName.replace(/\s+/g, "_")}_Resume.pdf`;
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                a.remove();
            } else {
                // Fallback: LaTeX code returned as JSON
                const data = await response.json();
                if (data.latex_code) {
                    setLatexCode(data.latex_code);
                } else if (data.error) {
                    throw new Error(data.error);
                }
            }
        } catch (err: any) {
            console.error(err);
            setError(err.message || "Failed to generate resume.");
        } finally {
            setGenerating(false);
        }
    };

    const handleSaveToProfile = async () => {
        if (!fullName || !email) {
            setError("Please fill in at least your name and email.");
            return;
        }
        setError(null);
        setIsSaving(true); // Use isSaving for this operation

        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;

        if (!token) {
            setError("Authentication error. Please sign in again.");
            setIsSaving(false);
            return;
        }

        const formData = {
            fullName, email, phone,
            linkedinUrl, githubUrl, portfolioUrl,
            summary, education, experience,
            skills, projects, certifications
        };

        const resumeName = window.prompt("Enter a name for this resume:", `${fullName}'s Resume`) || "My Builder Resume";
        if (resumeName === null) {
            setIsSaving(false); // Reset saving state if user cancels
            return;
        }

        try {
            const response = await fetch(apiUrl("/api/resume/save-to-profile/"), {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: resumeName,
                    resume_json: formData,
                    resume_text: latexCode || "" 
                }),
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.error || `Server returned ${response.status}`);
            }

            showToast("Resume saved to profile successfully!");
        } catch (err: any) {
            console.error(err);
            setError(err.message || "Failed to save resume profile.");
            showToast("Failed to save resume to profile.", "error");
        } finally {
            setIsSaving(false);
        }
    };

    const inputClass = "w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all font-medium";
    const labelClass = "block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5";

    return (
        <SidebarLayout>
            <div className="p-4 sm:p-8">
                <div className="max-w-4xl mx-auto space-y-8">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-6 gap-4">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center shadow-md">
                                <FileEdit className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Resume Builder</h1>
                                <p className="text-slate-500 text-sm font-medium mt-1">Fill in your details to generate an ATS-optimized resume</p>
                            </div>
                        </div>
                    </div>

                    {/* === SECTION 1: Personal Info === */}
                    <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                        <div className="flex items-center gap-2 mb-6">
                            <User className="w-5 h-5 text-blue-600" />
                            <h2 className="text-lg font-bold tracking-tight text-slate-900">Personal Information</h2>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className={labelClass}>Full Name *</label>
                                <input className={inputClass} placeholder="John Doe" value={fullName} onChange={e => setFullName(e.target.value)} />
                            </div>
                            <div>
                                <label className={labelClass}>Email *</label>
                                <input className={inputClass} type="email" placeholder="john@example.com" value={email} onChange={e => setEmail(e.target.value)} />
                            </div>
                            <div>
                                <label className={labelClass}>Phone</label>
                                <input className={inputClass} placeholder="+91 98765 43210" value={phone} onChange={e => setPhone(e.target.value)} />
                            </div>
                            <div>
                                <label className={labelClass}>LinkedIn URL</label>
                                <input className={inputClass} placeholder="https://linkedin.com/in/yourname" value={linkedinUrl} onChange={e => setLinkedinUrl(e.target.value)} />
                            </div>
                            <div>
                                <label className={labelClass}>GitHub URL</label>
                                <input className={inputClass} placeholder="https://github.com/yourname" value={githubUrl} onChange={e => setGithubUrl(e.target.value)} />
                            </div>
                            <div>
                                <label className={labelClass}>Portfolio URL</label>
                                <input className={inputClass} placeholder="https://yourportfolio.com (optional)" value={portfolioUrl} onChange={e => setPortfolioUrl(e.target.value)} />
                            </div>
                        </div>
                    </section>

                    {/* === SECTION 2: Professional Summary === */}
                    <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                        <div className="flex items-center gap-2 mb-6">
                            <Briefcase className="w-5 h-5 text-blue-600" />
                            <h2 className="text-lg font-bold tracking-tight text-slate-900">Professional Summary</h2>
                            <span className="text-xs text-slate-400 font-medium ml-1">(Optional)</span>
                        </div>
                        <textarea
                            className={`${inputClass} resize-none`}
                            rows={4}
                            placeholder="A brief summary of your career objectives and key qualifications..."
                            value={summary}
                            onChange={e => setSummary(e.target.value)}
                        />
                    </section>

                    {/* === SECTION 3: Education === */}
                    <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-2">
                                <GraduationCap className="w-5 h-5 text-blue-600" />
                                <h2 className="text-lg font-bold tracking-tight text-slate-900">Education</h2>
                            </div>
                            <button onClick={addEducation} className="flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors">
                                <Plus className="w-4 h-4" /> Add
                            </button>
                        </div>
                        <div className="space-y-6">
                            {education.map((edu, i) => (
                                <div key={i} className="relative bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
                                    {education.length > 1 && (
                                        <button onClick={() => removeEducation(i)} className="absolute top-3 right-3 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className={labelClass}>Institution</label>
                                            <input className={inputClass} placeholder="MIT" value={edu.institution} onChange={e => updateEducation(i, "institution", e.target.value)} />
                                        </div>
                                        <div>
                                            <label className={labelClass}>Degree</label>
                                            <input className={inputClass} placeholder="B.Tech in Computer Science" value={edu.degree} onChange={e => updateEducation(i, "degree", e.target.value)} />
                                        </div>
                                        <div>
                                            <label className={labelClass}>Dates</label>
                                            <input className={inputClass} placeholder="Aug 2023 -- May 2027" value={edu.dates} onChange={e => updateEducation(i, "dates", e.target.value)} />
                                        </div>
                                        <div>
                                            <label className={labelClass}>Location</label>
                                            <input className={inputClass} placeholder="Cambridge, MA" value={edu.location} onChange={e => updateEducation(i, "location", e.target.value)} />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <label className={labelClass}>Score / GPA</label>
                                            <input className={inputClass} placeholder="CPI: 9.0 / CGPA: 3.8" value={edu.score} onChange={e => updateEducation(i, "score", e.target.value)} />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* === SECTION 4: Technical Skills === */}
                    <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-2">
                                <Code className="w-5 h-5 text-blue-600" />
                                <h2 className="text-lg font-bold tracking-tight text-slate-900">Technical Skills</h2>
                            </div>
                            <button onClick={addSkillCategory} className="flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors">
                                <Plus className="w-4 h-4" /> Add Category
                            </button>
                        </div>
                        <div className="space-y-4">
                            {skills.map((skill, i) => (
                                <div key={i} className="relative bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                                    {skills.length > 1 && (
                                        <button onClick={() => removeSkillCategory(i)} className="absolute top-3 right-3 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div>
                                            <label className={labelClass}>Category</label>
                                            <input className={inputClass} placeholder="Programming Languages" value={skill.category} onChange={e => updateSkill(i, "category", e.target.value)} />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <label className={labelClass}>Skills (comma-separated)</label>
                                            <input className={inputClass} placeholder="Python, JavaScript, C++, SQL" value={skill.skills} onChange={e => updateSkill(i, "skills", e.target.value)} />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* === SECTION 5: Experience === */}
                    <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-2">
                                <Briefcase className="w-5 h-5 text-blue-600" />
                                <h2 className="text-lg font-bold tracking-tight text-slate-900">Experience</h2>
                            </div>
                            <button onClick={addExperience} className="flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors">
                                <Plus className="w-4 h-4" /> Add
                            </button>
                        </div>
                        <div className="space-y-6">
                            {experience.map((exp, i) => (
                                <div key={i} className="relative bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
                                    {experience.length > 1 && (
                                        <button onClick={() => removeExperience(i)} className="absolute top-3 right-3 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className={labelClass}>Job Title</label>
                                            <input className={inputClass} placeholder="Software Engineer Intern" value={exp.title} onChange={e => updateExperience(i, "title", e.target.value)} />
                                        </div>
                                        <div>
                                            <label className={labelClass}>Company</label>
                                            <input className={inputClass} placeholder="Google" value={exp.company} onChange={e => updateExperience(i, "company", e.target.value)} />
                                        </div>
                                        <div>
                                            <label className={labelClass}>Dates</label>
                                            <input className={inputClass} placeholder="Jan 2025 -- Present" value={exp.dates} onChange={e => updateExperience(i, "dates", e.target.value)} />
                                        </div>
                                        <div>
                                            <label className={labelClass}>Location</label>
                                            <input className={inputClass} placeholder="Bangalore, India" value={exp.location} onChange={e => updateExperience(i, "location", e.target.value)} />
                                        </div>
                                    </div>
                                    <div>
                                        <div className="flex items-center justify-between mb-2">
                                            <label className={labelClass}>Description Bullets</label>
                                            <button onClick={() => addExperienceBullet(i)} className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1">
                                                <Plus className="w-3 h-3" /> Add Bullet
                                            </button>
                                        </div>
                                        <div className="space-y-2">
                                            {exp.bullets.map((bullet, bi) => (
                                                <div key={bi} className="flex items-start gap-2">
                                                    <span className="text-slate-400 text-sm mt-3 font-mono">•</span>
                                                    <textarea
                                                        className={`${inputClass} resize-none flex-1`}
                                                        rows={2}
                                                        placeholder="Describe your responsibilities and achievements..."
                                                        value={bullet}
                                                        onChange={e => updateExperienceBullet(i, bi, e.target.value)}
                                                    />
                                                    {exp.bullets.length > 1 && (
                                                        <button onClick={() => removeExperienceBullet(i, bi)} className="mt-2.5 p-1 text-red-400 hover:text-red-600 rounded transition-colors">
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* === SECTION 6: Projects === */}
                    <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-2">
                                <FolderOpen className="w-5 h-5 text-blue-600" />
                                <h2 className="text-lg font-bold tracking-tight text-slate-900">Projects</h2>
                            </div>
                            <button onClick={addProject} className="flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors">
                                <Plus className="w-4 h-4" /> Add
                            </button>
                        </div>
                        <div className="space-y-6">
                            {projects.map((proj, i) => (
                                <div key={i} className="relative bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
                                    {projects.length > 1 && (
                                        <button onClick={() => removeProject(i)} className="absolute top-3 right-3 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div>
                                            <label className={labelClass}>Project Name</label>
                                            <input className={inputClass} placeholder="AI Chat Bot" value={proj.name} onChange={e => updateProject(i, "name", e.target.value)} />
                                        </div>
                                        <div>
                                            <label className={labelClass}>Tech Stack</label>
                                            <input className={inputClass} placeholder="React, Node.js, Gemini" value={proj.techStack} onChange={e => updateProject(i, "techStack", e.target.value)} />
                                        </div>
                                        <div>
                                            <label className={labelClass}>Date</label>
                                            <input className={inputClass} placeholder="2025" value={proj.date} onChange={e => updateProject(i, "date", e.target.value)} />
                                        </div>
                                    </div>
                                    <div>
                                        <div className="flex items-center justify-between mb-2">
                                            <label className={labelClass}>Description Bullets</label>
                                            <button onClick={() => addProjectBullet(i)} className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1">
                                                <Plus className="w-3 h-3" /> Add Bullet
                                            </button>
                                        </div>
                                        <div className="space-y-2">
                                            {proj.bullets.map((bullet, bi) => (
                                                <div key={bi} className="flex items-start gap-2">
                                                    <span className="text-slate-400 text-sm mt-3 font-mono">•</span>
                                                    <textarea
                                                        className={`${inputClass} resize-none flex-1`}
                                                        rows={2}
                                                        placeholder="Describe what you built and its impact..."
                                                        value={bullet}
                                                        onChange={e => updateProjectBullet(i, bi, e.target.value)}
                                                    />
                                                    {proj.bullets.length > 1 && (
                                                        <button onClick={() => removeProjectBullet(i, bi)} className="mt-2.5 p-1 text-red-400 hover:text-red-600 rounded transition-colors">
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* === SECTION 7: Certifications === */}
                    <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-2">
                                <Award className="w-5 h-5 text-blue-600" />
                                <h2 className="text-lg font-bold tracking-tight text-slate-900">Certifications & Achievements</h2>
                                <span className="text-xs text-slate-400 font-medium ml-1">(Optional)</span>
                            </div>
                            <button onClick={addCertification} className="flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors">
                                <Plus className="w-4 h-4" /> Add
                            </button>
                        </div>
                        {certifications.length === 0 ? (
                            <p className="text-sm text-slate-400 font-medium text-center py-4">No certifications added yet. Click &quot;Add&quot; to include one.</p>
                        ) : (
                            <div className="space-y-4">
                                {certifications.map((cert, i) => (
                                    <div key={i} className="relative bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                                        <button onClick={() => removeCertification(i)} className="absolute top-3 right-3 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            <div>
                                                <label className={labelClass}>Name</label>
                                                <input className={inputClass} placeholder="AWS Certified Developer" value={cert.name} onChange={e => updateCertification(i, "name", e.target.value)} />
                                            </div>
                                            <div>
                                                <label className={labelClass}>Issuer</label>
                                                <input className={inputClass} placeholder="Amazon Web Services" value={cert.issuer} onChange={e => updateCertification(i, "issuer", e.target.value)} />
                                            </div>
                                            <div>
                                                <label className={labelClass}>Date</label>
                                                <input className={inputClass} placeholder="2025" value={cert.date} onChange={e => updateCertification(i, "date", e.target.value)} />
                                            </div>
                                        </div>
                                        <div>
                                            <label className={labelClass}>Description</label>
                                            <input className={inputClass} placeholder="Brief description or achievement details..." value={cert.description} onChange={e => updateCertification(i, "description", e.target.value)} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    {/* Error */}
                    {error && (
                        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
                            <p className="text-sm text-red-800 font-semibold">{error}</p>
                        </div>
                    )}

                    {/* LaTeX Fallback Card */}
                    {latexCode && (
                        <div className="bg-white border border-emerald-200 rounded-2xl p-6 shadow-sm space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                                    <Download className="w-5 h-5 text-emerald-600" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">LaTeX Code Generated Successfully!</h3>
                                    <p className="text-sm text-slate-500 font-medium">Download the .tex file and upload it to Overleaf to compile your PDF.</p>
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <button
                                    onClick={handleDownloadTex}
                                    className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-xl transition-colors shadow-sm flex items-center gap-2"
                                >
                                    <Download className="w-4 h-4" />
                                    Download .tex File
                                </button>
                                <button
                                    onClick={handleCopyLatex}
                                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-colors shadow-sm"
                                >
                                    📋 Copy Code
                                </button>
                                <a
                                    href="https://www.overleaf.com/project"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold rounded-xl transition-colors shadow-sm"
                                >
                                    Open Overleaf →
                                </a>
                            </div>
                            <pre className="bg-slate-900 text-emerald-400 text-xs p-4 rounded-xl overflow-auto max-h-64 font-mono leading-relaxed">
                                {latexCode}
                            </pre>
                        </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex flex-col sm:flex-row gap-4">
                        <button
                            onClick={handleSaveToProfile}
                            disabled={isSaving || !fullName || !email}
                            className="flex-1 py-4 bg-white border border-blue-600 text-blue-600 hover:bg-blue-50 disabled:border-slate-200 disabled:text-slate-400 rounded-xl font-bold flex items-center justify-center gap-3 transition-all shadow-sm disabled:shadow-none tracking-wide text-base"
                        >
                            {isSaving ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                                <Save className="w-5 h-5" />
                            )}
                            SAVE TO MY PROFILE
                        </button>
                        <button
                            onClick={handleGenerate}
                            disabled={generating || !fullName || !email}
                            className="flex-[2] py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 text-white rounded-xl font-bold flex items-center justify-center gap-3 transition-all shadow-lg disabled:shadow-none tracking-wide text-base"
                        >
                            {generating ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    GENERATING...
                                </>
                            ) : (
                                <>
                                    <Download className="w-5 h-5" />
                                    GENERATE & DOWNLOAD PDF
                                </>
                            )}
                        </button>
                    </div>

                    <div className="pb-8" />
                </div>

                {/* Toast Notification */}
                {toast && (
                    <div className={`fixed bottom-8 right-8 px-6 py-4 rounded-xl shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4 duration-300 z-50 ${toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                        {toast.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                        <p className="font-bold text-sm tracking-wide">{toast.message}</p>
                    </div>
                )}
            </div>
        </SidebarLayout>
    );
}
