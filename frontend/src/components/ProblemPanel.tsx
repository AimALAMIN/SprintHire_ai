import { Code2, Hash, FileCheck2, Lightbulb } from "lucide-react";

export interface CodingProblem {
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  description: string;
  examples: Array<{ input: string; output: string; explanation?: string }>;
  constraints: string[];
}

const mockProblem: CodingProblem = {
  title: "1. Two Sum",
  difficulty: "Easy",
  description: "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.\n\nYou may assume that each input would have exactly one solution, and you may not use the same element twice.\n\nYou can return the answer in any order.",
  examples: [
    {
      input: "nums = [2,7,11,15], target = 9",
      output: "[0,1]",
      explanation: "Because nums[0] + nums[1] == 9, we return [0, 1]."
    },
    {
      input: "nums = [3,2,4], target = 6",
      output: "[1,2]"
    }
  ],
  constraints: [
    "2 <= nums.length <= 10^4",
    "-10^9 <= nums[i] <= 10^9",
    "-10^9 <= target <= 10^9",
    "Only one valid answer exists."
  ]
};

export default function ProblemPanel({ problem = mockProblem }: { problem?: CodingProblem }) {
  const getDifficultyColor = (diff: string) => {
    switch (diff) {
      case "Easy": return "text-emerald-400 bg-emerald-400/10 border-emerald-400/20";
      case "Medium": return "text-yellow-400 bg-yellow-400/10 border-yellow-400/20";
      case "Hard": return "text-red-400 bg-red-400/10 border-red-400/20";
      default: return "text-slate-400 bg-slate-400/10 border-slate-400/20";
    }
  };

  return (
    <div className="h-full bg-[#1e1e1e] rounded-2xl border border-white/10 shadow-2xl flex flex-col hide-scrollbar overflow-y-auto">
      {/* Header */}
      <div className="px-6 py-5 border-b border-white/5 sticky top-0 bg-[#1e1e1e]/95 backdrop-blur z-10 font-sans">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-8 h-8 rounded bg-indigo-500/20 flex items-center justify-center text-indigo-400">
            <Code2 className="w-4 h-4" />
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">{problem.title}</h2>
        </div>
        <div className={`inline-flex items-center px-2.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border ${getDifficultyColor(problem.difficulty)}`}>
          {problem.difficulty}
        </div>
      </div>

      {/* Content */}
      <div className="p-6 text-slate-300 font-sans space-y-8 flex-1">
        {/* Description */}
        <div className="prose prose-invert max-w-none text-sm leading-loose">
          <p className="whitespace-pre-wrap">{problem.description}</p>
        </div>

        {/* Examples */}
        <div>
          <h3 className="text-xs font-bold text-white flex items-center gap-2 uppercase tracking-widest mb-4">
            <Lightbulb className="w-4 h-4 text-indigo-400" />
            Examples
          </h3>
          <div className="space-y-4">
            {problem.examples.map((ex, idx) => (
              <div key={idx} className="bg-white/5 border border-white/10 rounded-xl p-4 font-mono text-xs">
                <div className="font-bold text-slate-400 mb-1">Example {idx + 1}:</div>
                <div className="text-white mt-2">
                  <span className="text-indigo-300">Input:</span> {ex.input}
                </div>
                <div className="text-white mt-1">
                  <span className="text-emerald-300">Output:</span> {ex.output}
                </div>
                {ex.explanation && (
                  <div className="text-slate-400 mt-2 font-sans text-xs italic">
                    Explanation: {ex.explanation}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Constraints */}
        <div>
          <h3 className="text-xs font-bold text-white flex items-center gap-2 uppercase tracking-widest mb-4">
            <Hash className="w-4 h-4 text-indigo-400" />
            Constraints
          </h3>
          <ul className="space-y-2">
            {problem.constraints.map((c, i) => (
              <li key={i} className="flex gap-3 text-sm text-slate-400 items-center">
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-500/50" />
                <code className="bg-white/5 px-2 py-0.5 rounded text-indigo-200">{c}</code>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
