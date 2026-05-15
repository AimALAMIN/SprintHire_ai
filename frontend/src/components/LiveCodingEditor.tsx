"use client";

import { useState, useEffect } from "react";
import Editor from "@monaco-editor/react";
import { Play, RotateCcw, AlertCircle, CheckCircle2 } from "lucide-react";
import { executeCode, RunCodeResponse } from "@/services/codeRunner";

interface LiveCodingEditorProps {
  onComplete?: (code: string, language: string, challenge?: any) => void;
  initialCode?: string;
  challenge?: any;
}

const DEFAULT_STARTER: Record<string, string> = {
  python: `class Solution:\n    def solve(self):\n        pass`,
  javascript: `class Solution {\n    solve() {\n\n    }\n}`,
  cpp: `#include <iostream>\n#include <vector>\n#include <string>\nusing namespace std;\n\nclass Solution {\npublic:\n    void solve() {\n\n    }\n};`,
  java: `import java.util.*;\n\nclass Solution {\n    public void solve() {\n\n    }\n}`
};

export default function LiveCodingEditor({ onComplete, initialCode, challenge }: LiveCodingEditorProps) {
  const [language, setLanguage] = useState("python");

  const dynamicStarterCode: Record<string, string> = challenge?.starters || {
    python: initialCode || DEFAULT_STARTER["python"],
    javascript: DEFAULT_STARTER["javascript"],
    cpp: DEFAULT_STARTER["cpp"],
    java: DEFAULT_STARTER["java"]
  };

  const [code, setCode] = useState(dynamicStarterCode["python"]);
  const [output, setOutput] = useState<string>("");
  const [isRunning, setIsRunning] = useState(false);

  const handleLanguageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const lang = e.target.value;
    setLanguage(lang);
    setCode(dynamicStarterCode[lang] || "");
    setOutput("");
  };

  const handleReset = () => {
    setCode(dynamicStarterCode[language] || "");
    setOutput("");
  };

  // Update code if initialCode prop changes after mounting
  useEffect(() => {
    if (initialCode) {
      if (language === "python") {
          setCode(dynamicStarterCode["python"]);
      }
    }
  }, [initialCode]);

  const buildFallbackHarness = (lang: string): string => {
    switch (lang) {
      case "python":
        return `\n# --- Auto Test Harness ---\nsol = Solution()\nprint("Code executed successfully.")\n`;
      case "javascript":
        return `\n// --- Auto Test Harness ---\nconst sol = new Solution();\nconsole.log("Code executed successfully.");\n`;
      case "cpp":
        return `\n// --- Auto Test Harness ---\nint main() {\n    Solution sol;\n    std::cout << "Code executed successfully." << std::endl;\n    return 0;\n}\n`;
      case "java":
        return `\n// --- Auto Test Harness ---\npublic class Main {\n    public static void main(String[] args) {\n        Solution sol = new Solution();\n        System.out.println("Code executed successfully.");\n    }\n}\n`;
      default:
        return "";
    }
  };

  const handleRun = async () => {
    setIsRunning(true);
    setOutput("Executing code...");
    try {
      // Use AI-generated harness if available and non-empty, otherwise use fallback
      const aiHarness = challenge?.harnesses?.[language] || "";
      const harness = aiHarness.trim() ? aiHarness : buildFallbackHarness(language);
      const fullCode = `${code}\n\n${harness}`;
      const res = await executeCode(language, fullCode);
      if (res.compile && res.compile.code !== 0) {
        setOutput(`Compilation Error:\n${res.compile.stderr}`);
      } else if (res.run.code !== 0) {
        setOutput(`Runtime Error:\n${res.run.stderr}\n${res.run.stdout}`);
      } else {
        setOutput(res.run.stdout || "Execution finished. No output.");
      }
    } catch (err: any) {
      setOutput(`Error: ${err.message}`);
    } finally {
      setIsRunning(false);
    }
  };

  const handleSubmit = () => {
    if(onComplete) {
      onComplete(code, language, challenge);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#1e1e1e] rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
      {/* Header toolbar */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#252526] border-b border-white/5">
        <div className="flex items-center gap-3">
          <select 
            value={language} 
            onChange={handleLanguageChange}
            className="bg-[#3c3c3c] text-white text-sm font-medium px-3 py-1.5 rounded outline-none border border-white/10 focus:border-indigo-500"
          >
            <option value="python">Python 3</option>
            <option value="javascript">JavaScript (Node)</option>
            <option value="cpp">C++ (GCC)</option>
            <option value="java">Java</option>
          </select>
          <button 
            onClick={handleReset}
            className="text-slate-400 hover:text-white transition-colors p-1"
            title="Reset to starter code"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={handleRun}
            disabled={isRunning}
            className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white text-sm font-bold px-4 py-1.5 rounded transition-colors"
          >
            {isRunning ? (
              <span className="w-4 h-4 rounded-full border-2 border-white/20 border-t-white animate-spin"></span>
            ) : (
              <Play className="w-4 h-4" />
            )}
            Run Code
          </button>
          
          <button 
            onClick={handleSubmit}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold px-4 py-1.5 rounded transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            Submit
          </button>
        </div>
      </div>

      {/* Editor Area */}
      <div className="flex-1 relative">
        <Editor
          height="100%"
          language={language === "cpp" ? "cpp" : language}
          theme="vs-dark"
          value={code}
          onChange={(val) => setCode(val || "")}
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            fontFamily: "monospace",
            lineHeight: 24,
            padding: { top: 16, bottom: 16 },
            scrollBeyondLastLine: false,
          }}
        />
      </div>

      {/* Terminal Output */}
      <div className="h-48 bg-[#000000] border-t border-white/10 p-4 font-mono text-sm overflow-auto text-slate-300">
        <div className="text-slate-500 mb-2 uppercase text-[10px] tracking-widest font-bold">Terminal Output</div>
        <pre className="whitespace-pre-wrap">{output || "Run your code to see output here..."}</pre>
      </div>
    </div>
  );
}
